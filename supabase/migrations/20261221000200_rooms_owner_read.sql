-- Room owners can read the room they just created (needed for INSERT ... RETURNING before the membership trigger is visible).
alter policy rooms_read on public.rooms using (owner = auth.uid() or private.is_room_member(id, auth.uid()));
