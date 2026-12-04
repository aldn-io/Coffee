-- Rating the partitions people brew, and counting who brewed them.
--
-- - recipe_ratings: 1 to 5, one per person and recipe, on someone else's published recipe;
-- - recipe_brews: one row per person who finished a recipe in guided mode (popularity);
-- - recipe_stats(): what the lists show, in totals only. Nobody reads who gave what.

create table public.recipe_ratings (
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  rated_at timestamptz not null default now(),
  primary key (recipe_id, user_id)
);

create table public.recipe_brews (
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  brewed_at timestamptz not null default now(),
  primary key (recipe_id, user_id)
);

alter table public.recipe_ratings enable row level security;
alter table public.recipe_brews enable row level security;
revoke all on public.recipe_ratings, public.recipe_brews from anon;

-- Ratings: my own only. A recipe is rated once it is published, and never by its author.
create policy "ratings: read mine" on public.recipe_ratings
  for select to authenticated using (user_id = (select auth.uid()));
create policy "ratings: rate others' published" on public.recipe_ratings
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.recipes r
      where r.id = recipe_id and r.published_at is not null and r.author_id <> (select auth.uid())
    )
  );
create policy "ratings: change mine" on public.recipe_ratings
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.recipes r
      where r.id = recipe_id and r.published_at is not null and r.author_id <> (select auth.uid())
    )
  );
create policy "ratings: take mine back" on public.recipe_ratings
  for delete to authenticated using (user_id = (select auth.uid()));

-- Brews: my own only, on a recipe I can see (published, or mine).
create policy "brews: read mine" on public.recipe_brews
  for select to authenticated using (user_id = (select auth.uid()));
create policy "brews: record mine" on public.recipe_brews
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.recipes r
      where r.id = recipe_id
        and (r.published_at is not null or r.author_id = (select auth.uid()))
    )
  );
create policy "brews: brew again" on public.recipe_brews
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- What the lists show, for the recipes the caller can see: the average rating (2 decimals), how
-- many ratings, and how many people other than the author brewed it. Security definer: it counts
-- every row, and returns totals only.
create function public.recipe_stats(p_recipe_ids uuid[])
returns table (recipe_id uuid, rating numeric, ratings int, brews int)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.id,
    (select round(avg(x.stars), 2) from public.recipe_ratings x where x.recipe_id = r.id),
    (select count(*)::int from public.recipe_ratings x where x.recipe_id = r.id),
    (select count(*)::int from public.recipe_brews b where b.recipe_id = r.id and b.user_id <> r.author_id)
  from public.recipes r
  where r.id = any(p_recipe_ids)
    and (r.published_at is not null or r.author_id = (select auth.uid()));
$$;

revoke execute on function public.recipe_stats from public, anon;
grant execute on function public.recipe_stats to authenticated;
