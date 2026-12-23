"use client";
/** The app's side of supabase/functions/guide: sends the conversation, gets back an answer and what was understood. */
import { findPlace, type PlaceRow } from "./places";
import type { Said } from "./chat";
import type { Wishes } from "./wishes";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const at = `${URL_}/functions/v1/guide`;

export interface Reply {
  heard?: string;
  say?: string;
  /** What the app should do: just answer, look for routes, show others, or look one up. */
  act?: "talk" | "find" | "more" | "about";
  about?: string;
  /** "From where I am." */
  here?: boolean;
  patch: Partial<Wishes>;
  clear: (keyof Wishes)[];
  /** A town that was named and isn't on the list. */
  unknownPlace?: string;
}
export class GuideError extends Error {
  constructor(public why: "off" | "rate" | "failed") {
    super(why);
  }
}

let on: Promise<boolean> | null = null;
/** Is the AI switched on? Asked once per visit; without an answer the app manages by itself. */
export function guideOn(): Promise<boolean> {
  if (!URL_ || !KEY) return Promise.resolve(false);
  return (on ??= fetch(at, { headers: { apikey: KEY }, signal: AbortSignal.timeout(8000) })
    .then((r) => r.json())
    .then((j) => j?.on === true)
    .catch(() => {
      on = null;
      return false;
    }));
}

/** One request: what was said so far, and (the second time) what the app found. */
export async function askGuide(said: Said, places: PlaceRow[], today: string): Promise<Reply> {
  if (!URL_ || !KEY) throw new GuideError("off");
  const r = await fetch(at, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: KEY },
    body: JSON.stringify(said),
    signal: AbortSignal.timeout(35_000),
  }).catch(() => null);
  if (!r?.ok) throw new GuideError(r?.status === 503 ? "off" : r?.status === 429 ? "rate" : "failed");
  return readReply(await r.json(), places, today);
}

export function readReply(j: Record<string, unknown>, places: PlaceRow[], today: string): Reply {
  const patch: Partial<Wishes> = {};
  for (const k of ["driveMin", "regions", "level", "minMin", "maxMin", "likes", "loop", "kids", "dogs", "noHeights"] as const) if (j[k] != null) Object.assign(patch, { [k]: j[k] });
  if (patch.regions && !patch.regions.length) delete patch.regions;
  if (typeof j.day === "string" && (j.day === "any" || (j.day >= today && !Number.isNaN(Date.parse(j.day))))) patch.day = j.day;
  const out: Reply = { patch, clear: (j.clear as (keyof Wishes)[]) ?? [], heard: j.heard as string, say: j.say as string, act: j.act as Reply["act"], about: j.about as string, here: j.here === true };
  if (typeof j.place === "string") {
    const p = findPlace(places, j.place, true);
    if (p) patch.place = p;
    else out.unknownPlace = j.place;
  }
  return out;
}

/** What was just said wins over what was known. */
export function mergeWishes(w: Wishes, patch: Partial<Wishes>, clear: (keyof Wishes)[] = []): Wishes {
  const out: Wishes = { ...w };
  for (const k of clear) delete out[k];
  // A new walking time replaces the old one whole, not one end of it.
  if (patch.maxMin != null || patch.minMin != null) {
    delete out.maxMin;
    delete out.minMin;
  }
  return Object.assign(out, patch);
}
