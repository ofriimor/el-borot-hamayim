"use client";
/**
 * Social layer: sign-in, profile, friends and shared rooms on Supabase.
 * Stored: a profile, aggregate stats (backpacks, trails, km, regions, achievements), activities the
 * user explicitly shares, and a private backup of the journal that only its owner can read
 * (src/lib/sync.ts). Photos and GPS tracks never leave the device.
 * Access is enforced server-side by Row Level Security.
 */
import { createBrowserClient } from "@supabase/ssr";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Region } from "./types";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const socialConfigured = Boolean(URL && KEY);

let client: SupabaseClient | null = null;
/** Tokens that arrived in an emailed link (#access_token=…&type=recovery), read once and removed from the address bar. */
let fromLink: { access_token: string; refresh_token: string; recovery: boolean } | null = null;
/** An emailed link that was already used or is too old comes back with an error instead (#error_code=…). */
let badLink = false;
export function sb(): SupabaseClient | null {
  if (!socialConfigured || typeof window === "undefined") return null;
  if (!client) {
    const h = new URLSearchParams(location.hash.slice(1));
    const access_token = h.get("access_token"),
      refresh_token = h.get("refresh_token");
    if (access_token && refresh_token) {
      fromLink = { access_token, refresh_token, recovery: h.get("type") === "recovery" };
      history.replaceState(history.state, "", location.pathname + location.search);
    }
    if (h.get("error_code") || h.get("error_description")) {
      badLink = true;
      history.replaceState(history.state, "", location.pathname + location.search);
    }
    client = createBrowserClient(URL!, KEY!);
  }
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
  regions: Partial<Record<Region, { routes: number; km: number }>>;
}

// ---------- session (shared across components) ----------
type Session = { user: User | null; profile: Profile | null; loading: boolean; /** Came from a "reset password" link: ask for a new one. */ recovery: boolean; /** Came from an emailed link that no longer works. */ badLink: boolean };
let session: Session = { user: null, profile: null, loading: true, recovery: false, badLink: false };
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
  if (badLink) emit({ badLink });
  c.auth.onAuthStateChange((e, s) => {
    if (e === "PASSWORD_RECOVERY") emit({ recovery: true });
    // Not awaited inside the callback: supabase-js holds its auth lock while it runs.
    setTimeout(() => loadProfile(s?.user ?? null), 0);
  });
  if (fromLink) {
    const { recovery, ...tokens } = fromLink;
    c.auth.setSession(tokens).then(({ error }) => emit(error ? { badLink: true, loading: false } : { recovery }));
  } else c.auth.getSession().then(({ data }) => !data.session && emit({ loading: false }));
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
/**
 * Email + password. The `signup` edge function opens an account that works right away; if it isn't deployed,
 * falls back to the normal sign-up, which returns "confirm" when the project emails a confirmation link.
 */
export async function signUp(name: string, email: string, password: string): Promise<"signed-in" | "confirm"> {
  const c = sb();
  if (!c) throw new Error("not configured");
  const mail = email.trim();
  const { error: fe } = await c.functions.invoke("signup", { body: { name: name.trim(), email: mail, password } });
  if (!fe) {
    await signIn(mail, password);
    return "signed-in";
  }
  const status = (fe as { context?: { status?: number } }).context?.status;
  if (status === 409) throw new Error("already registered");
  if (status === 403) throw new Error("phone only");
  if (status === 429) throw new Error("rate");
  if (status && status !== 404) throw new Error("unavailable");
  const { data, error } = await c.auth.signUp({
    email: mail,
    password,
    options: { emailRedirectTo: `${location.origin}/social`, data: { display_name: name.trim().slice(0, 40) } },
  });
  if (error) throw error;
  // For an existing address Supabase answers "ok" with no identities and sends nothing.
  if (data.user && !data.user.identities?.length) throw new Error("already registered");
  return data.session ? "signed-in" : "confirm";
}
/** Emails a link that opens /social with a "new password" form. Implicit flow, so it also works when the mail opens in another browser. */
export async function sendReset(email: string) {
  const c = createClient(URL!, KEY!, { auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "ebh-reset" } });
  const { error } = await c.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/social` });
  if (error) throw error;
}
export async function setPassword(password: string) {
  const { error } = await sb()!.auth.updateUser({ password });
  if (error) throw error;
  emit({ recovery: false });
}
export async function signIn(email: string, password: string) {
  const c = sb();
  if (!c) throw new Error("not configured");
  const { error } = await c.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
}
/**
 * What this project's sign-in offers right now (docs/social-setup.md). Each way in turns itself on when it is
 * enabled in the dashboard, so no release is needed. Phone "autoconfirm" would let anyone claim any number, so it counts as off.
 */
export interface AuthMethods {
  phone: boolean;
  google: boolean;
  passkey: boolean;
}
let methods: Promise<AuthMethods> | null = null;
export function authMethods(): Promise<AuthMethods> {
  const none = { phone: false, google: false, passkey: false };
  methods ??= fetch(`${URL}/auth/v1/settings`, { headers: { apikey: KEY! }, signal: AbortSignal.timeout(5000) })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((s) => ({
      phone: s?.external?.phone === true && s?.phone_autoconfirm !== true,
      google: s?.external?.google === true,
      passkey: s?.passkeys_enabled === true && typeof PublicKeyCredential !== "undefined",
    }))
    .catch(() => ((methods = null), none));
  return methods;
}
/** Leaves for Google and comes back to where the person was, invitation included. */
export async function signInGoogle() {
  const { error } = await sb()!.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname + location.search } });
  if (error) throw error;
}
/** Face, fingerprint or the phone's code, instead of a password. Free: nothing is sent to anyone. */
export async function signInPasskey() {
  const { error } = await sb()!.auth.signInWithPasskey();
  if (error) throw error;
}
export async function addPasskey() {
  const { error } = await sb()!.auth.registerPasskey();
  if (error) throw error;
}
export async function myPasskeys(): Promise<{ id: string; name: string; at: string }[]> {
  const { data, error } = await sb()!.auth.passkey.list();
  if (error) throw error;
  return (data ?? []).map((k) => ({ id: k.id, name: k.friendly_name || "", at: k.created_at }));
}
export async function removePasskey(passkeyId: string) {
  const { error } = await sb()!.auth.passkey.delete({ passkeyId });
  if (error) throw error;
}
/** The person closed the phone's own dialog; that is not an error. */
export const cancelled = (e: unknown) => /notallowed|abort|cancel/i.test(`${(e as Error)?.name} ${(e as { code?: string })?.code} ${(e as Error)?.message}`);

/** Texts a one-time code. Opens the account if the number is new. */
export async function sendCode(phone: string, link = false) {
  const c = sb()!;
  const { error } = link ? await c.auth.updateUser({ phone }) : await c.auth.signInWithOtp({ phone });
  if (error) throw error;
}
export async function verifyCode(phone: string, token: string, link = false) {
  const { error } = await sb()!.auth.verifyOtp({ phone, token, type: link ? "phone_change" : "sms" });
  if (error) throw error;
  if (link) await sb()!.auth.refreshSession();
}
/** Hebrew text for the auth errors people actually hit. */
export function authErrorText(e: unknown): string {
  const m = String((e as { message?: string })?.message ?? e).toLowerCase();
  if (m.includes("fetch") || m.includes("network") || m.includes("load failed") || m.includes("timed out") || m.includes("timeout")) return "אין חיבור לשרת. בדקו את הרשת ונסו שוב.";
  if (m.includes("token") && (m.includes("expired") || m.includes("invalid"))) return "הקוד לא נכון או שפג תוקפו.";
  if (m.includes("phone") && m.includes("already")) return "המספר הזה כבר מחובר לחשבון אחר.";
  if (m.includes("sms") || m.includes("phone provider")) return "לא הצלחנו לשלוח הודעה. נסו שוב בעוד דקה.";
  if (m.includes("invalid login")) return "האימייל או הסיסמה לא נכונים.";
  if (m.includes("email not confirmed")) return "צריך קודם לאשר את המייל. חפשו את ההודעה מאיתנו בתיבת הדואר.";
  if (m.includes("different from the old")) return "זו כבר הסיסמה שלכם. בחרו סיסמה אחרת.";
  if (m.includes("already registered") || m.includes("already been registered")) return "כבר יש חשבון עם המייל הזה. התחברו, או בחרו סיסמה חדשה.";
  if (m.includes("password") && (m.includes("6") || m.includes("short") || m.includes("weak"))) return "הסיסמה קצרה מדי. צריך לפחות 8 תווים.";
  if (m.includes("phone only")) return "דרך ההרשמה התחלפה. רעננו את הדף ונסו שוב.";
  if (m.includes("rate") || m.includes("security purposes") || m.includes("too many")) return "יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.";
  if (m.includes("passkey") || m.includes("credential") || m.includes("webauthn")) return "הכניסה בלי סיסמה לא הצליחה. נסו שוב, או היכנסו עם אימייל.";
  return "משהו השתבש. נסו שוב.";
}
export async function signOut() {
  const c = sb();
  if (!c) return;
  const { error } = await c.auth.signOut();
  if (error) await c.auth.signOut({ scope: "local" }); // no network: leave on this device at least
}
/** Removes the account and everything stored with it. The journal on this device stays. */
export async function deleteAccount() {
  const c = sb()!;
  const id = session.user!.id;
  const { data: files } = await c.storage.from("avatars").list(id);
  if (files?.length) await c.storage.from("avatars").remove(files.map((f) => `${id}/${f.name}`));
  const { error } = await c.rpc("delete_my_account");
  if (error) throw error;
  try {
    localStorage.removeItem("ebh:journal-owner"); // the hikes here can join another account later
  } catch {
    /* storage blocked */
  }
  await c.auth.signOut({ scope: "local" });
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
  /** Null while pending, or when the friend keeps their passport private. */
  total_points: number | null;
  km: number | null;
  trails_done: number | null;
}
export async function friendCards(): Promise<FriendCard[]> {
  const { data, error } = await sb()!.rpc("friend_cards");
  if (error) throw error;
  return (data as FriendCard[]) ?? [];
}
export type RequestResult = "sent" | "accepted" | "not-found" | "self" | "exists";
export const REQUEST_TEXT: Record<RequestResult, string> = {
  sent: "הבקשה נשלחה. ברגע שיאשרו, הדרכון שלהם יופיע כאן.",
  accepted: "אתם מוצ׳ילרים!",
  exists: "כבר יש ביניכם בקשה, או שאתם כבר מוצ׳ילרים.",
  self: "זה הקישור שלכם. שלחו אותו למוצ׳ילרים שלכם.",
  "not-found": "לא מצאנו מישהו עם הכינוי הזה.",
};
export async function requestFriend(handle: string): Promise<RequestResult> {
  const { data, error } = await sb()!.rpc("request_friend", { h: handle.trim() });
  if (error) throw error;
  return data as RequestResult;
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
    activities: ((acts as SharedActivity[] | null) ?? []).map((a) => ({ ...a, who: P.get(a.user_id)?.display_name || "מוצ׳ילר/ית" })),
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
    const { error } = await c.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg" });
    if (error) throw error;
    const url = c.storage.from("avatars").getPublicUrl(path).data.publicUrl;
    const old = session.profile?.avatar_url?.split("/avatars/")[1];
    await saveProfile({ avatar_url: url });
    if (old && old !== path) await c.storage.from("avatars").remove([old]); // replaced photos don't linger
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

/** One of the five portraits instead of a photo. A replaced photo is removed from storage. */
export async function setPortrait(n: number): Promise<string> {
  const v = `naomi:${n}`;
  const c = sb();
  if (c && session.user) {
    const old = session.profile?.avatar_url?.split("/avatars/")[1];
    await saveProfile({ avatar_url: v });
    if (old) await c.storage.from("avatars").remove([old]);
    return v;
  }
  localStorage.setItem(LOCAL_AVATAR, v);
  return v;
}

/** Without an account, the portrait is dealt once per device. */
export function avatarSeed(): string {
  const K = "ebh:avatar-seed";
  try {
    let s = localStorage.getItem(K);
    if (!s) localStorage.setItem(K, (s = crypto.randomUUID()));
    return s;
  } catch {
    return "guest";
  }
}

export function localAvatar(): string | null {
  try {
    return localStorage.getItem(LOCAL_AVATAR);
  } catch {
    return null;
  }
}
