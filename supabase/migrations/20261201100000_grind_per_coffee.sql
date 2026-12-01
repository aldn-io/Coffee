-- The dial answers one question: which grind for which coffee. That setting is the user's own,
-- for their own grinder, so it moves from the recipe to the collection. Recipes keep their own
-- grind (written for someone's grinder) and become extra content, on a page of their own: adding
-- a coffee no longer makes a starter recipe.

alter table public.user_coffees
  add column grind numeric(5, 1) check (grind >= 0 and grind <= 200);

-- Keep what the dial showed: the chosen recipe's grind, else the coffee's first published one.
update public.user_coffees uc
set grind = coalesce(
  (select r.grind from public.recipes r where r.id = uc.default_recipe_id),
  (
    select r.grind from public.recipes r
    where r.coffee_id = uc.coffee_id and r.published_at is not null
    order by r.num
    limit 1
  ),
  14
);

alter table public.user_coffees alter column grind set not null;

drop function public.add_coffee(
  uuid, text, text, text, public.roast, text, int, text, public.capture_source, text,
  text, text, jsonb, numeric, numeric, numeric, int, jsonb
);

alter table public.user_coffees drop column default_recipe_id;

create function public.add_coffee(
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
  p_grind numeric -- where the user's grinder starts for it
)
returns uuid -- the coffee id
language plpgsql
security invoker -- row level security applies as for direct writes
set search_path = ''
as $$
declare
  cid uuid := p_coffee_id;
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

  -- Serialise per user so two adds cannot take the same N°.
  perform pg_advisory_xact_lock(hashtext((select auth.uid())::text));
  select coalesce(max(uc.num), 0) + 1 into next_num
  from public.user_coffees uc where uc.user_id = (select auth.uid());

  insert into public.user_coffees (coffee_id, num, short_code, grind)
  values (cid, next_num, upper(left(p_short_code, 2)), coalesce(p_grind, 14));

  return cid;
end;
$$;

revoke execute on function public.add_coffee from public, anon;
grant execute on function public.add_coffee to authenticated;
