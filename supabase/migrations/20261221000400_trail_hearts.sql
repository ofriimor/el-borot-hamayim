-- Hearts on routes: anyone can heart a route once per device. Only totals are readable —
-- nobody (not even the owner of a device id) can list who hearted what.
create table if not exists public.trail_hearts (
  trail_id text not null check (length(trail_id) between 1 and 80),
  device_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (trail_id, device_id)
);
alter table public.trail_hearts enable row level security;
-- no policies: the table is reachable only through the functions below
revoke all on public.trail_hearts from anon, authenticated;

create or replace function public.heart_counts()
returns table (trail_id text, hearts bigint)
language sql stable security definer set search_path = public as $$
  select trail_id, count(*)::bigint from public.trail_hearts group by trail_id;
$$;

create or replace function public.set_heart(p_trail text, p_device uuid, p_on boolean)
returns bigint
language plpgsql security definer set search_path = public as $$
begin
  if p_on then
    insert into public.trail_hearts (trail_id, device_id) values (p_trail, p_device) on conflict do nothing;
  else
    delete from public.trail_hearts where trail_id = p_trail and device_id = p_device;
  end if;
  return (select count(*) from public.trail_hearts where trail_id = p_trail);
end;
$$;

revoke all on function public.heart_counts() from public;
revoke all on function public.set_heart(text, uuid, boolean) from public;
grant execute on function public.heart_counts() to anon, authenticated;
grant execute on function public.set_heart(text, uuid, boolean) to anon, authenticated;
