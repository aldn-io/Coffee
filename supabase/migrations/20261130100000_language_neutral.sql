-- Language-neutral data. The app's words live in its message catalogues (src/i18n), so the
-- database stores no French: roast names become identifiers, and the three steps every recipe
-- has (grind, start the shot, stop) are stored by kind and drawn in the reader's language
-- from the recipe's own numbers. Only steps people write keep their text.

alter type public.roast rename value 'claire' to 'light';
alter type public.roast rename value 'moyenne' to 'medium';
alter type public.roast rename value 'foncée' to 'dark';

alter table public.recipe_steps
  add column kind text not null default 'step' check (kind in ('grind', 'shot', 'stop', 'step'));
alter table public.recipe_steps alter column label drop not null;
alter table public.recipe_steps drop constraint recipe_steps_label_check;
-- A written step has its text; the generated ones never do.
alter table public.recipe_steps add constraint recipe_steps_label_check check (
  case when kind = 'step' then coalesce(char_length(label) between 1 and 200, false)
  else label is null end
);

-- Both functions that write steps now pass the kind through (and an empty label as none).

create or replace function public.publish_recipe(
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
  p_steps jsonb -- [{ kind, meta, label, note, is_extra, extra_object, at_s }]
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

  insert into public.recipe_steps (recipe_id, position, kind, meta, label, note, is_extra, extra_object, at_s)
  select
    rid,
    (s.ord - 1)::int,
    coalesce(s.step ->> 'kind', 'step'),
    coalesce(s.step ->> 'meta', ''),
    nullif(trim(s.step ->> 'label'), ''),
    nullif(trim(s.step ->> 'note'), ''),
    coalesce((s.step ->> 'is_extra')::boolean, false),
    s.step ->> 'extra_object',
    (s.step ->> 'at_s')::int
  from jsonb_array_elements(p_steps) with ordinality as s(step, ord);

  return rid;
end;
$$;

create or replace function public.add_coffee(
  p_coffee_id uuid, -- a known shared coffee (barcode match), or null to create one
  p_region text,
  p_country text,
  p_roaster text,
  p_roast public.roast,
  p_process text,
  p_weight_g int,
  p_barcode text,
  p_source public.capture_source,
  p_short_code text,
  -- Starter recipe, used only when the coffee has no published recipe yet.
  p_machine text,
  p_grinder text,
  p_grinder_scale jsonb,
  p_grind numeric,
  p_dose_g numeric,
  p_yield_g numeric,
  p_time_s int,
  p_steps jsonb
)
returns uuid -- the coffee id
language plpgsql
security invoker -- row level security applies as for direct writes
set search_path = ''
as $$
declare
  cid uuid := p_coffee_id;
  rid uuid;
  next_num int;
begin
  if (select auth.uid()) is null then
    raise exception 'sign in first';
  end if;

  -- Known barcode: reuse that coffee instead of creating a twin.
  if cid is null and nullif(trim(p_barcode), '') is not null then
    select c.id into cid from public.coffees c where c.barcode = trim(p_barcode);
  end if;

  if cid is null then
    insert into public.coffees (region, country, roaster, roast, process, weight_g, barcode, source)
    values (
      trim(p_region), trim(p_country), coalesce(trim(p_roaster), ''), p_roast,
      nullif(trim(p_process), ''), p_weight_g, nullif(trim(p_barcode), ''), coalesce(p_source, 'manual')
    )
    -- Someone added the same barcode a moment ago (after our lookup): take theirs.
    on conflict (barcode) do nothing
    returning id into cid;
    if cid is null then
      select c.id into cid from public.coffees c where c.barcode = trim(p_barcode);
    end if;
  end if;

  -- Already in the collection: nothing to add.
  if exists (
    select 1 from public.user_coffees uc where uc.user_id = (select auth.uid()) and uc.coffee_id = cid
  ) then
    return cid;
  end if;

  select r.id into rid
  from public.recipes r
  where r.coffee_id = cid and r.published_at is not null
  order by r.num
  limit 1;

  if rid is null then
    if jsonb_typeof(p_steps) <> 'array' or jsonb_array_length(p_steps) = 0 then
      raise exception 'a starter recipe needs steps';
    end if;
    insert into public.recipes (
      coffee_id, machine, grinder, grinder_scale, grind, dose_g, yield_g, time_s, published_at
    ) values (
      cid, coalesce(p_machine, ''), coalesce(p_grinder, ''), p_grinder_scale,
      p_grind, p_dose_g, p_yield_g, p_time_s, null -- private until the user publishes their own
    )
    returning id into rid;

    insert into public.recipe_steps (recipe_id, position, kind, meta, label, note, is_extra, extra_object, at_s)
    select
      rid,
      (s.ord - 1)::int,
      coalesce(s.step ->> 'kind', 'step'),
      coalesce(s.step ->> 'meta', ''),
      nullif(trim(s.step ->> 'label'), ''),
      nullif(trim(s.step ->> 'note'), ''),
      coalesce((s.step ->> 'is_extra')::boolean, false),
      s.step ->> 'extra_object',
      (s.step ->> 'at_s')::int
    from jsonb_array_elements(p_steps) with ordinality as s(step, ord);
  end if;

  -- Serialise per user so two adds cannot take the same N°.
  perform pg_advisory_xact_lock(hashtext((select auth.uid())::text));
  select coalesce(max(uc.num), 0) + 1 into next_num
  from public.user_coffees uc where uc.user_id = (select auth.uid());

  insert into public.user_coffees (coffee_id, num, short_code, default_recipe_id)
  values (cid, next_num, upper(left(p_short_code, 2)), rid);

  return cid;
end;
$$;
