-- Hearts work without signing in, so the function itself has to refuse a script: only ids shaped like a route,
-- and a limited number of new hearts per connection and per day. Only a salted hash of the address is kept, for a day.
create table if not exists private.heart_salt (salt text not null);
insert into private.heart_salt select encode(extensions.gen_random_bytes(24), 'hex') where not exists (select 1 from private.heart_salt);
create table if not exists private.heart_attempts (
  who text not null,
  created_at timestamptz not null default now()
);
create index if not exists heart_attempts_recent on private.heart_attempts (created_at, who);
alter table private.heart_salt enable row level security;
alter table private.heart_attempts enable row level security;
revoke all on private.heart_salt, private.heart_attempts from public, anon, authenticated;

create or replace function public.set_heart(p_trail text, p_device uuid, p_on boolean) returns bigint
language plpgsql security definer set search_path = '' as $$
declare h json; me text;
begin
  if p_trail is null or p_device is null or p_trail !~ '^(osm-h?[0-9]{1,12}|[a-z]+(-[a-z]+){1,6})$' then
    raise exception 'unknown route' using errcode = '22023';
  end if;
  if p_on then
    if not exists (select 1 from public.trail_hearts where trail_id = p_trail and device_id = p_device) then
      h := nullif(current_setting('request.headers', true), '')::json;
      me := md5((select salt from private.heart_salt limit 1) || coalesce(h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1), 'unknown'));
      delete from private.heart_attempts where created_at < now() - interval '1 day';
      if (select count(*) from private.heart_attempts where who = me and created_at > now() - interval '1 hour') >= 120
        or (select count(*) from private.heart_attempts) >= 5000 then
        raise exception 'rate limit' using errcode = '54000';
      end if;
      insert into private.heart_attempts (who) values (me);
      insert into public.trail_hearts (trail_id, device_id) values (p_trail, p_device) on conflict do nothing;
    end if;
  else
    delete from public.trail_hearts where trail_id = p_trail and device_id = p_device;
  end if;
  return (select count(*) from public.trail_hearts where trail_id = p_trail);
end $$;

-- Numbers other people see stay within what a person can walk, so nobody can break a friend's screen with them.
alter table public.profile_stats
  add constraint profile_stats_sane check (total_points <= 10000000 and trails_done <= 100000 and segments_done <= 100000 and km <= 1000000);
alter table public.shared_activities
  add constraint shared_activities_sane check ((km is null or km between 0 and 100000) and (points is null or points <= 1000000) and date between '1900-01-01' and '2200-01-01');

-- One account can't fill the database with rooms or shared hikes.
create or replace function private.cap_rows() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'rooms' then
    if (select count(*) from public.rooms where owner = new.owner) >= 50 then raise exception 'rate limit' using errcode = '54000'; end if;
  elsif (select count(*) from public.shared_activities where user_id = new.user_id) >= 5000
    and not exists (select 1 from public.shared_activities where user_id = new.user_id and local_id = new.local_id) then
    raise exception 'rate limit' using errcode = '54000';
  end if;
  return new;
end $$;
revoke all on function private.cap_rows() from public, anon, authenticated;
create trigger rooms_cap before insert on public.rooms for each row execute function private.cap_rows();
create trigger shared_activities_cap before insert on public.shared_activities for each row execute function private.cap_rows();
