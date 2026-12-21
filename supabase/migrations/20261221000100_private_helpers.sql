-- Relationship helpers live in a schema the API does not expose, so they cannot be
-- called as RPCs to probe who is friends with whom; RLS policies still use them.
create schema if not exists private;
grant usage on schema private to authenticated;

create function private.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.friendships f where f.status = 'accepted'
    and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a)));
$$;
create function private.share_room(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.room_members x join public.room_members y on x.room_id = y.room_id
    where x.user_id = a and y.user_id = b);
$$;
create function private.is_room_member(r uuid, u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.room_members m where m.room_id = r and m.user_id = u);
$$;
create function private.can_view(viewer uuid, owner uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select viewer = owner or exists (
    select 1 from public.profiles p where p.id = owner and (
      (p.visibility = 'public' and viewer is not null)
      or (p.visibility = 'friends' and viewer is not null and (private.are_friends(viewer, owner) or private.share_room(viewer, owner)))
    ));
$$;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

alter policy profiles_read on public.profiles using (private.can_view(auth.uid(), id));
alter policy stats_read on public.profile_stats using (private.can_view(auth.uid(), user_id));
alter policy acts_read on public.shared_activities using (
  user_id = auth.uid() or (private.can_view(auth.uid(), user_id) and exists (select 1 from public.profiles p where p.id = user_id and p.show_activities)));
alter policy rooms_read on public.rooms using (private.is_room_member(id, auth.uid()));
alter policy members_read on public.room_members using (private.is_room_member(room_id, auth.uid()));

drop function public.can_view(uuid, uuid);
drop function public.are_friends(uuid, uuid);
drop function public.share_room(uuid, uuid);
drop function public.is_room_member(uuid, uuid);

-- Trigger functions are not callable by anyone.
revoke execute on function public.handle_new_user(), public.room_owner_joins() from authenticated, anon, public;
