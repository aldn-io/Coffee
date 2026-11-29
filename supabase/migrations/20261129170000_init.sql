-- Ma caféothèque — initial schema (PLAN.md §2).
--
-- Shared: coffees (one row per real coffee) and published recipes with their steps.
-- Private: each user's profile, collection (user_coffees) and equipment.
-- Every table has row level security; the app only talks to Postgres as `authenticated`.

-- ── Types ────────────────────────────────────────────────────────────────────
create type public.roast as enum ('claire', 'moyenne', 'foncée');
create type public.equipment_type as enum ('machine', 'grinder', 'scale', 'kettle', 'other');
create type public.capture_source as enum ('registry', 'photo', 'manual', 'claude');

-- ── Profiles ─────────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text check (char_length(first_name) between 1 and 40),
  units text not null default 'g' check (units in ('g')),
  lang text not null default 'fr' check (lang in ('fr')),
  active_grinder_id uuid, -- FK added after equipment
  created_at timestamptz not null default now()
);

comment on column public.profiles.first_name is
  'Shown on Le comptoir and signed on recipes. From the SSO profile when available, else asked once.';

-- New auth user → profile. First name from SSO claims when the provider sends one.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, first_name)
  values (
    new.id,
    nullif(left(trim(coalesce(
      new.raw_user_meta_data ->> 'given_name',
      split_part(new.raw_user_meta_data ->> 'name', ' ', 1),
      ''
    )), 40), '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── Equipment (private) ──────────────────────────────────────────────────────
create table public.equipment (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  type public.equipment_type not null,
  brand text,
  model text not null check (char_length(model) between 1 and 80),
  shelf_slot int not null check (shelf_slot >= 1),
  source public.capture_source not null default 'manual',
  -- Grinders: { "min": 0, "max": 30, "majorEvery": 5 }
  grind_scale jsonb check (
    grind_scale is null or (
      jsonb_typeof(grind_scale -> 'min') = 'number'
      and jsonb_typeof(grind_scale -> 'max') = 'number'
      and jsonb_typeof(grind_scale -> 'majorEvery') = 'number'
    )
  ),
  created_at timestamptz not null default now(),
  unique (user_id, shelf_slot)
);

alter table public.profiles
  add constraint profiles_active_grinder_fk
  foreign key (active_grinder_id) references public.equipment (id) on delete set null;

-- ── Coffees (shared) ─────────────────────────────────────────────────────────
create table public.coffees (
  id uuid primary key default gen_random_uuid(),
  barcode text unique,
  region text not null check (char_length(region) between 1 and 60),
  country text not null check (char_length(country) between 1 and 60),
  roaster text not null default '',
  roast public.roast,
  process text,
  weight_g int check (weight_g > 0),
  photo_path text,
  source public.capture_source not null default 'manual',
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── Recipes (shared once published) ──────────────────────────────────────────
create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  coffee_id uuid not null references public.coffees (id) on delete cascade,
  num int not null default 0, -- « PARTITION N° 01 », per coffee: always set by the insert trigger
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  author_name text not null default '', -- signature, set by trigger from the author's profile
  title text check (char_length(title) <= 60),
  machine text not null default '',
  grinder text not null default '',
  grinder_scale jsonb,
  grind numeric(5, 1) not null check (grind >= 0),
  dose_g numeric(5, 1) not null check (dose_g > 0),
  yield_g numeric(6, 1) not null check (yield_g > 0),
  time_s int not null check (time_s > 0),
  preinfusion_s int not null default 0 check (preinfusion_s >= 0),
  with_milk boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique (coffee_id, num)
);

-- On insert: number the recipe within its coffee and sign it with the author's first name.
-- Security definer: numbering must see every recipe of the coffee, drafts of others included,
-- and the signature must come from the profile, never from the client.
create function public.prepare_recipe()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Serialise per coffee so two publishes cannot take the same number.
  perform pg_advisory_xact_lock(hashtext(new.coffee_id::text));
  select coalesce(max(r.num), 0) + 1 into new.num
  from public.recipes r where r.coffee_id = new.coffee_id;

  select p.first_name into new.author_name from public.profiles p where p.id = new.author_id;
  if new.author_name is null then
    raise exception 'set a first name before signing a recipe';
  end if;
  return new;
end;
$$;

create trigger recipes_prepare
  before insert on public.recipes
  for each row execute function public.prepare_recipe();

-- The signature and the number never change after insert.
create function public.freeze_recipe_identity()
returns trigger
language plpgsql
as $$
begin
  new.num := old.num;
  new.author_name := old.author_name;
  new.author_id := old.author_id;
  new.coffee_id := old.coffee_id;
  return new;
end;
$$;

create trigger recipes_freeze
  before update on public.recipes
  for each row execute function public.freeze_recipe_identity();

create table public.recipe_steps (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  position int not null check (position >= 0),
  meta text not null default '',
  label text not null check (char_length(label) between 1 and 200),
  note text check (char_length(note) <= 400),
  is_extra boolean not null default false,
  extra_object text check (extra_object in ('chocolate')),
  at_s int,
  cup jsonb,
  unique (recipe_id, position)
);

-- ── Collection (private): a coffee in one user's caféothèque ─────────────────
create table public.user_coffees (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  coffee_id uuid not null references public.coffees (id) on delete cascade,
  num int not null check (num >= 1), -- N° in this user's collection
  short_code text not null check (char_length(short_code) = 2),
  default_recipe_id uuid references public.recipes (id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (user_id, coffee_id),
  unique (user_id, num)
);

create index recipes_coffee_idx on public.recipes (coffee_id);
create index recipe_steps_recipe_idx on public.recipe_steps (recipe_id, position);
create index equipment_user_idx on public.equipment (user_id);

-- ── Row level security ───────────────────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.equipment enable row level security;
alter table public.coffees enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_steps enable row level security;
alter table public.user_coffees enable row level security;

-- Signed-out visitors get nothing.
revoke all on all tables in schema public from anon;

-- Profiles: your own row only (signatures live on recipes, not here).
create policy "own profile: read" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "own profile: update" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Equipment: your own shelf only.
create policy "own equipment" on public.equipment
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Coffees: everyone signed in reads and adds; only who added a coffee corrects it (decision 9).
create policy "coffees: read" on public.coffees
  for select to authenticated using (true);
create policy "coffees: add" on public.coffees
  for insert to authenticated with check (created_by = (select auth.uid()));
create policy "coffees: correct own" on public.coffees
  for update to authenticated
  using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()));

-- Recipes: published ones are shared; drafts stay with their author.
create policy "recipes: read published or own" on public.recipes
  for select to authenticated
  using (published_at is not null or author_id = (select auth.uid()));
create policy "recipes: write own" on public.recipes
  for insert to authenticated with check (author_id = (select auth.uid()));
create policy "recipes: update own" on public.recipes
  for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));
create policy "recipes: delete own" on public.recipes
  for delete to authenticated using (author_id = (select auth.uid()));

-- Steps follow their recipe.
create policy "steps: read with recipe" on public.recipe_steps
  for select to authenticated
  using (exists (
    select 1 from public.recipes r
    where r.id = recipe_id and (r.published_at is not null or r.author_id = (select auth.uid()))
  ));
create policy "steps: write own recipe" on public.recipe_steps
  for all to authenticated
  using (exists (select 1 from public.recipes r where r.id = recipe_id and r.author_id = (select auth.uid())))
  with check (exists (select 1 from public.recipes r where r.id = recipe_id and r.author_id = (select auth.uid())));

-- Collection: your own only.
create policy "own collection" on public.user_coffees
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- The active grinder must be one of your own.
create function public.check_active_grinder()
returns trigger
language plpgsql
as $$
begin
  if new.active_grinder_id is not null and not exists (
    select 1 from public.equipment e
    where e.id = new.active_grinder_id and e.user_id = new.id and e.type = 'grinder'
  ) then
    raise exception 'active grinder must be one of your grinders';
  end if;
  return new;
end;
$$;

create trigger profiles_active_grinder
  before insert or update of active_grinder_id on public.profiles
  for each row execute function public.check_active_grinder();

-- ── Publishing: a recipe and its steps in one transaction ────────────────────
-- Security invoker: row level security applies as for direct writes.
create function public.publish_recipe(
  p_coffee_id uuid,
  p_title text,
  p_machine text,
  p_grinder text,
  p_grinder_scale jsonb,
  p_grind numeric,
  p_dose_g numeric,
  p_yield_g numeric,
  p_time_s int,
  p_preinfusion_s int,
  p_steps jsonb -- [{ meta, label, note, is_extra, extra_object, at_s }]
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  rid uuid;
begin
  if jsonb_typeof(p_steps) <> 'array' or jsonb_array_length(p_steps) = 0 then
    raise exception 'a recipe needs at least one step';
  end if;

  insert into public.recipes (
    coffee_id, title, machine, grinder, grinder_scale,
    grind, dose_g, yield_g, time_s, preinfusion_s, published_at
  ) values (
    p_coffee_id, nullif(trim(p_title), ''), coalesce(p_machine, ''), coalesce(p_grinder, ''),
    p_grinder_scale, p_grind, p_dose_g, p_yield_g, p_time_s, coalesce(p_preinfusion_s, 0), now()
  )
  returning id into rid;

  insert into public.recipe_steps (recipe_id, position, meta, label, note, is_extra, extra_object, at_s)
  select
    rid,
    (s.ord - 1)::int,
    coalesce(s.step ->> 'meta', ''),
    s.step ->> 'label',
    nullif(trim(s.step ->> 'note'), ''),
    coalesce((s.step ->> 'is_extra')::boolean, false),
    s.step ->> 'extra_object',
    (s.step ->> 'at_s')::int
  from jsonb_array_elements(p_steps) with ordinality as s(step, ord);

  return rid;
end;
$$;

revoke execute on function public.publish_recipe from public, anon;
grant execute on function public.publish_recipe to authenticated;
