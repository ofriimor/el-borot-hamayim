-- Least privilege. Row Level Security already decided WHICH rows; this also limits WHAT can be done to them,
-- so a mistake in one layer is caught by the other.

-- Signed-out visitors have no business in these tables at all.
revoke all on public.profiles, public.profile_stats, public.friendships, public.rooms, public.room_members, public.shared_activities, public.journals from anon;

-- Signed-in: only what the app does. Rows are created by triggers and functions.
revoke all on public.profiles, public.profile_stats, public.friendships, public.rooms, public.room_members, public.shared_activities, public.journals from authenticated;
grant select on public.profiles, public.profile_stats, public.friendships, public.rooms, public.room_members, public.shared_activities, public.journals to authenticated;
grant update (display_name, handle, avatar_url, visibility, show_activities, updated_at) on public.profiles to authenticated;
grant update (total_points, trails_done, segments_done, km, achievements, regions, updated_at) on public.profile_stats to authenticated;
grant update (status), delete on public.friendships to authenticated;       -- requests are sent through request_friend()
grant insert (name), update (name), delete on public.rooms to authenticated; -- owner and code are set by the database
grant delete on public.room_members to authenticated;                        -- joining goes through join_room()
grant insert, update, delete on public.shared_activities to authenticated;
grant insert, update, delete on public.journals to authenticated;

-- Sharing the same hike again updates it.
create policy acts_update on public.shared_activities for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- A profile photo can only be a file the person uploaded here, never a link that reports who looked at it.
alter table public.profiles drop constraint profiles_avatar_url_check;
alter table public.profiles add constraint profiles_avatar_url_check check (
  avatar_url is null or avatar_url ~ ('^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/avatars/' || id::text || '/[A-Za-z0-9._-]+$'));
alter table public.profile_stats add constraint profile_stats_achievements_check check (jsonb_typeof(achievements) = 'array' and pg_column_size(achievements) < 2048);

-- Replacing a photo removes the old file, which needs the owner to see their own files.
create policy "avatars: owner sees" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Room codes: eight characters instead of six.
alter table public.rooms alter column code set default upper(substr(md5(gen_random_uuid()::text), 1, 8));

-- Not used by the app; request_friend() covers it without returning names for guessed handles.
drop function if exists public.find_by_handle(text);

-- One person can't flood others with requests.
create or replace function public.request_friend(h text) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); target uuid; f friendships%rowtype;
begin
  if me is null then raise exception 'not signed in'; end if;
  select id into target from profiles where handle = lower(ltrim(trim(h), '@'));
  if target is null then return 'not-found'; end if;
  if target = me then return 'self'; end if;
  select * into f from friendships where (requester = me and addressee = target) or (requester = target and addressee = me);
  if found then
    if f.status = 'pending' and f.addressee = me then
      update friendships set status = 'accepted' where id = f.id;
      return 'accepted';
    end if;
    return 'exists';
  end if;
  if (select count(*) from friendships where requester = me and status = 'pending') >= 50 then raise exception 'rate limit'; end if;
  insert into friendships (requester, addressee) values (me, target) on conflict do nothing;
  return 'sent';
end $$;

create index if not exists friendships_requester_idx on public.friendships (requester);
create index if not exists friendships_addressee_idx on public.friendships (addressee);
create index if not exists room_members_user_idx on public.room_members (user_id);
create index if not exists rooms_owner_idx on public.rooms (owner);

-- Policies ask for the user id once per query instead of once per row.
do $$
declare p record; q text; w text;
begin
  for p in select * from pg_policies where schemaname = 'public' and (coalesce(qual, '') || coalesce(with_check, '')) ~ 'auth\.uid\(\)'
      and (coalesce(qual, '') || coalesce(with_check, '')) !~* 'select auth\.uid\(\)' loop
    q := replace(p.qual, 'auth.uid()', '(select auth.uid())');
    w := replace(p.with_check, 'auth.uid()', '(select auth.uid())');
    execute format('alter policy %I on public.%I %s %s', p.policyname, p.tablename,
      case when q is not null then 'using (' || q || ')' else '' end, case when w is not null then 'with check (' || w || ')' else '' end);
  end loop;
end $$;
