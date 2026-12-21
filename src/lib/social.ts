"use client";
/**
 * Social layer: sign-in, profile, friends and shared rooms on Supabase.
 * The journal never leaves the device. Only what the user chooses is stored:
 * a profile, aggregate stats (backpacks, trails, km, achievements) and activities
 * they explicitly share. Access is enforced server-side by Row Level Security.
 */
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { useEffect, useState, useSyncExternalStore } from "react";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const socialConfigured = Boolean(URL && KEY);

let client: SupabaseClient | null = null;
export function sb(): SupabaseClient | null {
  if (!socialConfigured || typeof window === "undefined") return null;
  if (!client) client = createBrowserClient(URL!, KEY!);
  return client;
}

export type Visibility = "private" | "friends" | "public";
export interface Profile {
  id: string;
  display_name: string;
  avatar_url: string | null;
  handle: string | null;
  visibility: Visibility;
  show_activities: boolean;
}
export interface Stats {
  user_id: string;
  total_points: number;
  trails_done: number;
  segments_done: number;
  km: number;
  achievements: string[];
}

// ---------- session (shared across components) ----------
type Session = { user: User | null; profile: Profile | null; loading: boolean };
let session: Session = { user: null, profile: null, loading: true };
const subs = new Set<() => void>();
const emit = (s: Partial<Session>) => {
  session = { ...session, ...s };
  subs.forEach((f) => f());
};
let started = false;
async function loadProfile(u: User | null) {
  if (!u) return emit({ user: null, profile: null, loading: false });
  const { data } = await sb()!.from("profiles").select("*").eq("id", u.id).maybeSingle();
  emit({ user: u, profile: (data as Profile) ?? null, loading: false });
}
function start() {
  if (started) return;
  started = true;
  const c = sb();
  if (!c) return emit({ loading: false });
  c.auth.getUser().then(({ data }) => loadProfile(data.user));
  c.auth.onAuthStateChange((_e, s) => loadProfile(s?.user ?? null));
}
export function useSession(): Session {
  useEffect(start, []);
  return useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => session,
    () => session,
  );
}
export const refreshProfile = () => loadProfile(session.user);

// ---------- auth ----------
/** Email + password. Returns "signed-in", or "confirm" when the project asks new users to confirm their email first. */
export async function signUp(name: string, email: string, password: string): Promise<"signed-in" | "confirm"> {
  const c = sb();
  if (!c) throw new Error("not configured");
  const { data, error } = await c.auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: `${location.origin}/social`, data: { display_name: name.trim().slice(0, 40) } },
  });
  if (error) throw error;
  return data.session ? "signed-in" : "confirm";
}
export async function signIn(email: string, password: string) {
  const c = sb();
  if (!c) throw new Error("not configured");
  const { error } = await c.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
}
/** Hebrew text for the auth errors people actually hit. */
export function authErrorText(e: unknown): string {
  const m = String((e as { message?: string })?.message ?? e).toLowerCase();
  if (m.includes("invalid login")) return "האימייל או הסיסמה לא נכונים.";
  if (m.includes("email not confirmed")) return "צריך קודם לאשר את המייל — חפשו את ההודעה מאיתנו בתיבת הדואר.";
  if (m.includes("already registered") || m.includes("already been registered")) return "כבר יש חשבון עם המייל הזה. נסו להתחבר.";
  if (m.includes("password") && (m.includes("6") || m.includes("short") || m.includes("weak"))) return "הסיסמה קצרה מדי — לפחות 8 תווים.";
  if (m.includes("rate") || m.includes("too many")) return "יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.";
  return "משהו השתבש. נסו שוב.";
}
export async function signOut() {
  await sb()?.auth.signOut();
}

// ---------- profile ----------
export async function saveProfile(p: Partial<Omit<Profile, "id">>) {
  const c = sb()!;
  const { error } = await c.from("profiles").update({ ...p, updated_at: new Date().toISOString() }).eq("id", session.user!.id);
  if (error) throw error;
  await refreshProfile();
}

/** Publishes aggregate numbers only — never locations, dates of hikes or the journal. */
export async function syncStats(s: Omit<Stats, "user_id">) {
  const c = sb();
  if (!c || !session.user) return;
  await c.from("profile_stats").update({ ...s, updated_at: new Date().toISOString() }).eq("user_id", session.user.id);
}

export async function getProfileWithStats(id: string): Promise<{ profile: Profile; stats: Stats | null; activities: SharedActivity[] } | null> {
  const c = sb()!;
  const { data: profile } = await c.from("profiles").select("*").eq("id", id).maybeSingle();
  if (!profile) return null; // RLS: not visible to this viewer
  const [{ data: stats }, { data: acts }] = await Promise.all([
    c.from("profile_stats").select("*").eq("user_id", id).maybeSingle(),
    c.from("shared_activities").select("*").eq("user_id", id).order("date", { ascending: false }).limit(10),
  ]);
  return { profile: profile as Profile, stats: (stats as Stats) ?? null, activities: (acts as SharedActivity[]) ?? [] };
}

// ---------- shared activities ----------
export interface SharedActivity {
  id: string;
  user_id: string;
  local_id: string;
  title: string;
  sub: string | null;
  date: string;
  km: number | null;
  points: number | null;
}
export async function shareActivity(a: Omit<SharedActivity, "id" | "user_id">) {
  const { error } = await sb()!.from("shared_activities").upsert({ ...a, user_id: session.user!.id }, { onConflict: "user_id,local_id" });
  if (error) throw error;
}
export async function unshareActivity(localId: string) {
  await sb()!.from("shared_activities").delete().eq("user_id", session.user!.id).eq("local_id", localId);
}
export async function isShared(localId: string) {
  const c = sb();
  if (!c || !session.user) return false;
  const { data } = await c.from("shared_activities").select("id").eq("user_id", session.user.id).eq("local_id", localId).maybeSingle();
  return !!data;
}

// ---------- friends ----------
export interface FriendCard {
  friendship_id: string;
  other: string;
  status: "pending" | "accepted";
  incoming: boolean;
  display_name: string;
  avatar_url: string | null;
}
export async function friendCards(): Promise<FriendCard[]> {
  const { data, error } = await sb()!.rpc("friend_cards");
  if (error) throw error;
  return (data as FriendCard[]) ?? [];
}
export async function requestFriend(handle: string): Promise<"sent" | "not-found" | "self" | "exists"> {
  const c = sb()!;
  const { data } = await c.rpc("find_by_handle", { h: handle.trim().replace(/^@/, "") });
  const target = (data as { id: string }[] | null)?.[0];
  if (!target) return "not-found";
  if (target.id === session.user!.id) return "self";
  const { error } = await c.from("friendships").insert({ addressee: target.id });
  if (error) return error.code === "23505" ? "exists" : (() => { throw error; })();
  return "sent";
}
export async function acceptFriend(friendshipId: string) {
  const { error } = await sb()!.from("friendships").update({ status: "accepted" }).eq("id", friendshipId);
  if (error) throw error;
}
export async function removeFriend(friendshipId: string) {
  const { error } = await sb()!.from("friendships").delete().eq("id", friendshipId);
  if (error) throw error;
}

// ---------- rooms ----------
export interface Room {
  id: string;
  name: string;
  code: string;
  owner: string;
}
export interface RoomMember {
  user_id: string;
  profile: Profile | null; // null when that member's profile is private
  stats: Stats | null;
}
export async function myRooms(): Promise<Room[]> {
  const { data, error } = await sb()!.from("rooms").select("*").order("created_at");
  if (error) throw error;
  return (data as Room[]) ?? [];
}
export async function createRoom(name: string): Promise<Room> {
  const { data, error } = await sb()!.from("rooms").insert({ name: name.trim().slice(0, 60) }).select().single();
  if (error) throw error;
  return data as Room;
}
export async function joinRoom(code: string): Promise<string> {
  const { data, error } = await sb()!.rpc("join_room", { c: code });
  if (error) throw error;
  return data as string;
}
export async function leaveRoom(roomId: string) {
  const { error } = await sb()!.from("room_members").delete().eq("room_id", roomId).eq("user_id", session.user!.id);
  if (error) throw error;
}
export async function deleteRoom(roomId: string) {
  const { error } = await sb()!.from("rooms").delete().eq("id", roomId);
  if (error) throw error;
}
export async function roomDetails(roomId: string): Promise<{ room: Room; members: RoomMember[]; activities: (SharedActivity & { who: string })[] } | null> {
  const c = sb()!;
  const { data: room } = await c.from("rooms").select("*").eq("id", roomId).maybeSingle();
  if (!room) return null;
  const { data: mem } = await c.from("room_members").select("user_id").eq("room_id", roomId);
  const ids = (mem ?? []).map((m) => m.user_id as string);
  const [{ data: profiles }, { data: stats }, { data: acts }] = await Promise.all([
    c.from("profiles").select("*").in("id", ids),
    c.from("profile_stats").select("*").in("user_id", ids),
    c.from("shared_activities").select("*").in("user_id", ids).order("date", { ascending: false }).limit(20),
  ]);
  const P = new Map((profiles as Profile[] | null)?.map((p) => [p.id, p]) ?? []);
  const S = new Map((stats as Stats[] | null)?.map((s) => [s.user_id, s]) ?? []);
  return {
    room: room as Room,
    members: ids.map((id) => ({ user_id: id, profile: P.get(id) ?? null, stats: S.get(id) ?? null })),
    activities: ((acts as SharedActivity[] | null) ?? []).map((a) => ({ ...a, who: P.get(a.user_id)?.display_name || "חבר/ה" })),
  };
}

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data: T | null; error: string | null; loading: boolean }>({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    fn()
      .then((d) => alive && setState({ data: d, error: null, loading: false }))
      .catch((e) => alive && setState({ data: null, error: String(e?.message ?? e), loading: false }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { ...state, reload: () => setTick((t) => t + 1) };
}

// ---------- avatar ----------
const LOCAL_AVATAR = "ebh:avatar";

/** Square-crop and shrink a picked photo to a light JPEG (so it uploads fast and never ships the original). */
async function avatarBlob(file: File, size = 384): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(bmp.width, bmp.height);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  c.getContext("2d")!.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, size, size);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("image"))), "image/jpeg", 0.86));
}

/** Signed in: uploads to the avatars bucket and saves it on the profile (friends see it).
 *  Not signed in: kept on this device only. Returns the URL to show. */
export async function setAvatar(file: File): Promise<string> {
  const blob = await avatarBlob(file);
  const c = sb();
  if (c && session.user) {
    const path = `${session.user.id}/avatar-${Date.now()}.jpg`;
    const { error } = await c.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg", upsert: true });
    if (error) throw error;
    const url = c.storage.from("avatars").getPublicUrl(path).data.publicUrl;
    await saveProfile({ avatar_url: url });
    return url;
  }
  const dataUrl = await new Promise<string>((res) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.readAsDataURL(blob);
  });
  try {
    localStorage.setItem(LOCAL_AVATAR, dataUrl);
  } catch {
    /* storage full: still show it this session */
  }
  return dataUrl;
}

export function localAvatar(): string | null {
  try {
    return localStorage.getItem(LOCAL_AVATAR);
  } catch {
    return null;
  }
}
