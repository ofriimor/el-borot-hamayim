-- One harmless question a day (src/app/api/alive) so the free plan does not pause the project. Reads nothing.
create or replace function public.alive() returns boolean language sql stable set search_path = '' as $$ select true $$;
revoke all on function public.alive() from public;
grant execute on function public.alive() to anon, authenticated;
