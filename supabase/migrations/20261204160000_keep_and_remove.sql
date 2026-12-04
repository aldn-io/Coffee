-- Writing a recipe: published for everyone or kept for me, and my own changed in place.
-- Removing a coffee from my dial.

-- publish_recipe: a new recipe (p_recipe_id null) or one of mine rewritten in place, published
-- for everyone (p_publish) or kept for me (published_at null: only its author reads it, RLS).
-- Once published, a recipe stays published: other people may have rated it or brewed it.
-- The previous signature stays callable: both new parameters have defaults.
drop function public.publish_recipe(
  uuid, text, text, text, jsonb, numeric, numeric, numeric, int, int, jsonb
);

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
  p_steps jsonb, -- [{ kind, meta, label, note, is_extra, extra_object, at_s }]
  p_publish boolean default true,
  p_recipe_id uuid default null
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

  if p_recipe_id is null then
    insert into public.recipes (
      coffee_id, title, machine, grinder, grinder_scale,
      grind, dose_g, yield_g, time_s, preinfusion_s, published_at
    ) values (
      p_coffee_id, nullif(trim(p_title), ''), coalesce(p_machine, ''), coalesce(p_grinder, ''),
      p_grinder_scale, p_grind, p_dose_g, p_yield_g, p_time_s, coalesce(p_preinfusion_s, 0),
      case when p_publish then now() end
    )
    returning id into rid;
  else
    -- RLS: only my own recipe changes (and the trigger keeps its author and signature).
    update public.recipes set
      title = nullif(trim(p_title), ''),
      machine = coalesce(p_machine, ''),
      grinder = coalesce(p_grinder, ''),
      grinder_scale = p_grinder_scale,
      grind = p_grind,
      dose_g = p_dose_g,
      yield_g = p_yield_g,
      time_s = p_time_s,
      preinfusion_s = coalesce(p_preinfusion_s, 0),
      published_at = case when p_publish then coalesce(published_at, now()) else published_at end
    where id = p_recipe_id and coffee_id = p_coffee_id and author_id = (select auth.uid())
    returning id into rid;
    if rid is null then
      raise exception 'no such recipe of mine' using errcode = 'P0002';
    end if;
    delete from public.recipe_steps where recipe_id = rid;
  end if;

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

revoke execute on function public.publish_recipe from public, anon;
grant execute on function public.publish_recipe to authenticated;

-- Taking a coffee off my dial: its number, my grind and my chosen recipe for it go, and so do
-- the recipes I kept for myself on it. What I published stays, and the coffee stays for others.
create function public.remove_coffee(p_coffee_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.user_coffees
  where user_id = (select auth.uid()) and coffee_id = p_coffee_id;
  if not found then
    raise exception 'not on my dial' using errcode = 'P0002';
  end if;
  delete from public.recipes
  where coffee_id = p_coffee_id and author_id = (select auth.uid()) and published_at is null;
end;
$$;

revoke execute on function public.remove_coffee from public, anon;
grant execute on function public.remove_coffee to authenticated;
