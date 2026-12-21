-- Rate limit for the `signup` edge function. Only a salted hash of the address is kept, for one day.
-- No policies: only the function (service role) can touch it.
create table public.signup_attempts (
  id         bigint generated always as identity primary key,
  who        text not null,
  created_at timestamptz not null default now()
);
create index signup_attempts_recent on public.signup_attempts (created_at, who);
alter table public.signup_attempts enable row level security;
revoke all on public.signup_attempts from anon, authenticated;
