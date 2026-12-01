-- P4 — capture flows: add a coffee to your collection in one transaction.
--
-- A coffee only shows on the dial screen with a recipe (its grind places the marker). So adding one
-- also picks its default recipe: the first published recipe when the coffee is already known
-- (found in the registry), else a private starter recipe from the editor's skeleton that
-- the user can rewrite.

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

revoke execute on function public.add_coffee from public, anon;
grant execute on function public.add_coffee to authenticated;
