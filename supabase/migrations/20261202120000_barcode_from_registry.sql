-- A barcode always stands for what the registry (Open Food Facts) says about it.
--
-- Before: the first person to add a coffee with a barcode, by photo or by hand, wrote what every
-- later scan of that barcode showed, and could still change it. Now:
-- - only a registry coffee carries a barcode; it is the registry's answer, kept so a scan does
--   not ask again, and nobody edits it;
-- - a coffee read from a photo, typed, or corrected after a scan is the user's own: no barcode.

-- Coffees that were not the registry's lose their barcode (their owners keep them).
update public.coffees set barcode = null where barcode is not null and source <> 'registry';

alter table public.coffees
  add constraint coffees_barcode_from_registry check (barcode is null or source = 'registry');

-- Only one's own coffees without a barcode can be corrected; the registry's stay as it said.
drop policy "coffees: correct own" on public.coffees;
create policy "coffees: correct own" on public.coffees
  for update to authenticated
  using (created_by = (select auth.uid()) and barcode is null)
  with check (created_by = (select auth.uid()) and barcode is null);

-- The registry's answer for a barcode, kept as a coffee (by the server, at scan time). The same
-- barcode scanned again, by anyone, finds it.
create function public.registry_coffee(
  p_barcode text,
  p_region text,
  p_country text,
  p_roaster text,
  p_roast public.roast,
  p_process text,
  p_weight_g int
)
returns uuid
language plpgsql
security invoker -- row level security applies as for direct writes
set search_path = ''
as $$
declare
  cid uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'sign in first';
  end if;
  insert into public.coffees (region, country, roaster, roast, process, weight_g, barcode, source)
  values (
    trim(p_region), trim(p_country), coalesce(trim(p_roaster), ''), p_roast,
    nullif(trim(p_process), ''), p_weight_g, trim(p_barcode), 'registry'
  )
  on conflict (barcode) do nothing
  returning id into cid;
  if cid is null then
    select c.id into cid from public.coffees c where c.barcode = trim(p_barcode);
  end if;
  return cid;
end;
$$;

revoke execute on function public.registry_coffee from public, anon;
grant execute on function public.registry_coffee to authenticated;

-- Adding to my collection: a registry coffee (by its id, as the scan found it), or a coffee of my
-- own, made here, without a barcode.
drop function public.add_coffee(
  uuid, text, text, text, public.roast, text, int, text, public.capture_source, text, numeric
);

create function public.add_coffee(
  p_coffee_id uuid, -- a registry coffee, or null to make one of my own
  p_region text,
  p_country text,
  p_roaster text,
  p_roast public.roast,
  p_process text,
  p_weight_g int,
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

  if cid is not null then
    if not exists (select 1 from public.coffees c where c.id = cid and c.barcode is not null) then
      raise exception 'not a registry coffee';
    end if;
  else
    insert into public.coffees (region, country, roaster, roast, process, weight_g, source)
    values (
      trim(p_region), trim(p_country), coalesce(trim(p_roaster), ''), p_roast,
      nullif(trim(p_process), ''), p_weight_g,
      case when p_source = 'registry' then 'manual' else coalesce(p_source, 'manual') end
    )
    returning id into cid;
  end if;

  -- Already in my collection: nothing to add.
  if exists (
    select 1 from public.user_coffees uc where uc.user_id = (select auth.uid()) and uc.coffee_id = cid
  ) then
    return cid;
  end if;

  -- One number per coffee in my collection, in the order they came.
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
