-- Private notes to the owner: a mistake on a route, a privacy request, a copyright claim.
-- Anyone may send one, through send_report only. Nobody can read them through the API; the owner reads them in the dashboard.
create table public.reports (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind       text not null check (kind in ('trail', 'privacy', 'rights', 'access', 'other')),
  trail      text check (char_length(trail) <= 80),
  body       text not null check (char_length(body) between 3 and 2000),
  contact    text check (char_length(contact) <= 120)
);
create index reports_created on public.reports (created_at);
alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;

-- Returns false when too many came in at once, so a flood cannot fill the database.
create function public.send_report(kind text, trail text, body text, contact text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('public.send_report'));
  if (select count(*) from public.reports r where r.created_at > now() - interval '1 hour') >= 30
     or (select count(*) from public.reports r where r.created_at > now() - interval '1 day') >= 150 then
    return false;
  end if;
  insert into public.reports (kind, trail, body, contact) values (send_report.kind, send_report.trail, send_report.body, send_report.contact);
  return true;
end $$;
revoke all on function public.send_report(text, text, text, text) from public;
grant execute on function public.send_report(text, text, text, text) to anon, authenticated;

-- The daily question (src/app/api/alive) now also deletes what was promised to be short-lived. It still returns no data.
create or replace function public.alive() returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from public.signup_attempts where created_at < now() - interval '1 day';
  delete from public.guide_uses where created_at < now() - interval '1 day';
  delete from public.reports where created_at < now() - interval '1 year';
  return true;
end $$;
revoke all on function public.alive() from public;
grant execute on function public.alive() to anon, authenticated;
