-- Friends that work out of the box, a richer friend passport, and a private journal backup.

-- 1) Accepting a request may only change its status. Before this, the addressee could also rewrite
--    `requester` and forge a friendship with someone who never asked.
revoke update on public.friendships from anon, authenticated;
grant update (status) on public.friendships to authenticated;

-- 2) New people are visible to accepted friends (not to strangers) and get a handle, so an invite link exists at once.
alter table public.profiles alter column visibility set default 'friends';
alter table public.profiles alter column show_activities set default true;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, display_name, handle)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'display_name', ''), 40), 'm' || substr(md5(gen_random_uuid()::text), 1, 8))
  on conflict do nothing;
  insert into profile_stats (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
update public.profiles set handle = 'm' || substr(md5(gen_random_uuid()::text), 1, 8) where handle is null;

-- 3) Where someone walks, as totals per region: {"golan": {"routes": 2, "km": 14.5}}. No places, no dates.
alter table public.profile_stats add column if not exists regions jsonb not null default '{}'::jsonb
  check (jsonb_typeof(regions) = 'object' and pg_column_size(regions) < 4096);

-- 4) Friend cards carry the numbers, but only when the friend's own setting lets me see them.
drop function public.friend_cards();
create function public.friend_cards() returns table (friendship_id uuid, other uuid, status text, incoming boolean, display_name text, avatar_url text, total_points int, km numeric, trails_done int)
language sql stable security definer set search_path = public as $$
  select f.id, p.id, f.status, f.addressee = auth.uid(), p.display_name, p.avatar_url, s.total_points, s.km, s.trails_done
  from friendships f
  join profiles p on p.id = (case when f.requester = auth.uid() then f.addressee else f.requester end)
  left join profile_stats s on s.user_id = p.id and f.status = 'accepted' and private.can_view(auth.uid(), p.id)
  where auth.uid() in (f.requester, f.addressee)
  order by s.total_points desc nulls last, p.display_name;
$$;

-- 5) Ask to be friends. If they already asked me, that settles it.
create function public.request_friend(h text) returns text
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
  insert into friendships (requester, addressee) values (me, target) on conflict do nothing;
  return 'sent';
end $$;
revoke execute on function public.friend_cards(), public.request_friend(text) from public, anon;
grant execute on function public.friend_cards(), public.request_friend(text) to authenticated;

-- 6) Private backup of the journal (entries only; photos stay on the device). Only its owner can read or write it.
create table public.journals (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data       jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 2097152),
  updated_at timestamptz not null default now()
);
alter table public.journals enable row level security;
revoke all on public.journals from anon;
grant select, insert, update, delete on public.journals to authenticated;
create policy journals_own on public.journals for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
