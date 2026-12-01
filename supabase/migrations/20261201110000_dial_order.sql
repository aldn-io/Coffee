-- How the dial lines coffees up: by name (A to Z) or by roaster. A view preference, kept with
-- the profile so it follows the user from one device to another. Language-neutral ids.
alter table public.profiles
  add column dial_order text not null default 'name' check (dial_order in ('name', 'roaster'));
