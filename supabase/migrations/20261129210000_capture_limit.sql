-- P5 — a per-user ceiling on Claude calls (bag photos, appliance photos, registry tidying).
-- Each call is recorded; past 30 in the last hour the next one is refused. The limit lives here,
-- not in the request: a client calling the function directly cannot raise it.

create table public.capture_calls (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('bag', 'appliance', 'registry')),
  at timestamptz not null default now()
);

create index capture_calls_user_at_idx on public.capture_calls (user_id, at desc);

-- No policies: only the function below touches this table.
alter table public.capture_calls enable row level security;
revoke all on public.capture_calls from anon, authenticated;

create function public.take_capture_call(p_kind text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  used int;
begin
  if uid is null then
    return false;
  end if;
  -- One caller at a time per user, so parallel requests cannot all slip under the limit.
  perform pg_advisory_xact_lock(hashtext('capture:' || uid::text));
  select count(*) into used
  from public.capture_calls c
  where c.user_id = uid and c.at > now() - interval '1 hour';
  if used >= 30 then
    return false;
  end if;
  insert into public.capture_calls (user_id, kind) values (uid, p_kind);
  delete from public.capture_calls c where c.user_id = uid and c.at < now() - interval '1 day';
  return true;
end;
$$;

revoke execute on function public.take_capture_call from public, anon;
grant execute on function public.take_capture_call to authenticated;
