-- אל בורות המים — social layer (profiles, friends, shared rooms).
-- Journals stay on the device. The server only holds what a user chooses to share:
-- a profile, aggregate stats, and activities they explicitly publish. No location history.
-- Every table has Row Level Security; cross-user checks go through SECURITY DEFINER helpers.

create table public.profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  display_name    text not null default '' check (char_length(display_name) <= 40),
  avatar_url      text check (avatar_url is null or avatar_url ~ '^https://'),
  handle          text unique check (handle ~ '^[a-z0-9_]{3,24}$'),
  -- private: only me · friends: accepted friends and room-mates · public: anyone signed in with the link
  visibility      text not null default 'private' check (visibility in ('private','friends','public')),
  show_activities boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.profile_stats (
  user_id        uuid primary key references public.profiles(id) on delete cascade,
  total_points   int not null default 0 check (total_points >= 0),
  trails_done    int not null default 0 check (trails_done >= 0),
  segments_done  int not null default 0 check (segments_done >= 0),
  km             numeric(8,1) not null default 0 check (km >= 0),
  achievements   jsonb not null default '[]'::jsonb,
  updated_at     timestamptz not null default now()
);

create table public.shared_activities (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  local_id    text not null check (char_length(local_id) <= 64),
  title       text not null check (char_length(title) <= 120),
  sub         text check (char_length(sub) <= 160),
  date        date not null,
  km          numeric(7,1),
  points      int check (points >= 0),
  created_at  timestamptz not null default now(),
  unique (user_id, local_id)
);

create table public.friendships (
  id         uuid primary key default gen_random_uuid(),
  requester  uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  addressee  uuid not null references public.profiles(id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  check (requester <> addressee)
);
create unique index friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));

create table public.rooms (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 60),
  code       text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  owner      uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.room_members (
  room_id   uuid not null references public.rooms(id) on delete cascade,
  user_id   uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

-- ---------- helpers (bypass RLS internally, expose only booleans or minimal rows) ----------
create function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from friendships f where f.status = 'accepted'
    and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a)));
$$;

create function public.share_room(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from room_members x join room_members y on x.room_id = y.room_id
    where x.user_id = a and y.user_id = b);
$$;

create function public.is_room_member(r uuid, u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from room_members m where m.room_id = r and m.user_id = u);
$$;

-- Can `viewer` see `owner`'s profile and stats?
create function public.can_view(viewer uuid, owner uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select viewer = owner or exists (
    select 1 from profiles p where p.id = owner and (
      (p.visibility = 'public' and viewer is not null)
      or (p.visibility = 'friends' and viewer is not null and (public.are_friends(viewer, owner) or public.share_room(viewer, owner)))
    ));
$$;

-- Find someone by their handle to send a request: name and avatar only.
create function public.find_by_handle(h text) returns table (id uuid, display_name text, avatar_url text)
language sql stable security definer set search_path = public as $$
  select p.id, p.display_name, p.avatar_url from profiles p where p.handle = lower(h) and auth.uid() is not null;
$$;

-- Names and avatars of people who sent me a request or are my friends (so requests can be shown).
create function public.friend_cards() returns table (friendship_id uuid, other uuid, status text, incoming boolean, display_name text, avatar_url text)
language sql stable security definer set search_path = public as $$
  select f.id, case when f.requester = auth.uid() then f.addressee else f.requester end,
         f.status, f.addressee = auth.uid(), p.display_name, p.avatar_url
  from friendships f join profiles p on p.id = (case when f.requester = auth.uid() then f.addressee else f.requester end)
  where auth.uid() in (f.requester, f.addressee);
$$;

-- Join a room with its invite code.
create function public.join_room(c text) returns uuid
language plpgsql security definer set search_path = public as $$
declare r uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id into r from rooms where code = upper(trim(c));
  if r is null then raise exception 'room not found'; end if;
  insert into room_members (room_id, user_id) values (r, auth.uid()) on conflict do nothing;
  return r;
end $$;

-- Room owner becomes its first member.
create function public.room_owner_joins() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into room_members (room_id, user_id) values (new.id, new.owner) on conflict do nothing;
  return new;
end $$;
create trigger rooms_owner_joins after insert on public.rooms for each row execute function public.room_owner_joins();

-- New users get an empty, private profile.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id) values (new.id) on conflict do nothing;
  insert into profile_stats (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

revoke execute on function public.are_friends(uuid, uuid), public.share_room(uuid, uuid), public.is_room_member(uuid, uuid), public.can_view(uuid, uuid), public.find_by_handle(text), public.friend_cards(), public.join_room(text), public.room_owner_joins(), public.handle_new_user() from public, anon;
grant execute on function public.can_view(uuid, uuid), public.find_by_handle(text), public.friend_cards(), public.join_room(text), public.is_room_member(uuid, uuid), public.are_friends(uuid, uuid), public.share_room(uuid, uuid) to authenticated;

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.profile_stats enable row level security;
alter table public.shared_activities enable row level security;
alter table public.friendships enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;

create policy profiles_read on public.profiles for select to authenticated using (public.can_view(auth.uid(), id));
create policy profiles_write on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy stats_read on public.profile_stats for select to authenticated using (public.can_view(auth.uid(), user_id));
create policy stats_write on public.profile_stats for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy acts_read on public.shared_activities for select to authenticated using (
  user_id = auth.uid() or (public.can_view(auth.uid(), user_id) and exists (select 1 from profiles p where p.id = user_id and p.show_activities)));
create policy acts_insert on public.shared_activities for insert to authenticated with check (user_id = auth.uid());
create policy acts_delete on public.shared_activities for delete to authenticated using (user_id = auth.uid());

create policy fr_read on public.friendships for select to authenticated using (auth.uid() in (requester, addressee));
create policy fr_request on public.friendships for insert to authenticated with check (requester = auth.uid() and status = 'pending');
create policy fr_accept on public.friendships for update to authenticated using (addressee = auth.uid()) with check (addressee = auth.uid() and status = 'accepted');
create policy fr_remove on public.friendships for delete to authenticated using (auth.uid() in (requester, addressee));

create policy rooms_read on public.rooms for select to authenticated using (public.is_room_member(id, auth.uid()));
create policy rooms_create on public.rooms for insert to authenticated with check (owner = auth.uid());
create policy rooms_rename on public.rooms for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy rooms_delete on public.rooms for delete to authenticated using (owner = auth.uid());

create policy members_read on public.room_members for select to authenticated using (public.is_room_member(room_id, auth.uid()));
create policy members_leave on public.room_members for delete to authenticated using (
  user_id = auth.uid() or exists (select 1 from rooms r where r.id = room_id and r.owner = auth.uid()));
