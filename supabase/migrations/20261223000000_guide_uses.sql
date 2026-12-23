-- How often the hike guide was asked, to limit each address. Only the edge function (service role) reads or writes it.
create table public.guide_uses (
  id bigint generated always as identity primary key,
  who text not null,
  created_at timestamptz not null default now()
);
create index guide_uses_recent on public.guide_uses (created_at, who);
alter table public.guide_uses enable row level security;
revoke all on public.guide_uses from anon, authenticated;
