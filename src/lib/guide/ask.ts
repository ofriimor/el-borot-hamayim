"use client";
/** The app's side of supabase/functions/guide: sends the conversation, gets back an answer and what was understood. */
import { findPlace, type PlaceRow } from "./places";
import type { Said } from "./chat";
import type { PlanAsk } from "./plan";
import type { Wishes } from "./wishes";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const at = `${URL_}/functions/v1/guide`;

export interface Reply {
  heard?: string;
  say?: string;
  /** What the app should do: just answer, look for routes, show others, look one up, or plan several days. */
  act?: "talk" | "find" | "more" | "about" | "plan";
  /** For a plan: the trail by name, and what was said about the days. */
  plan?: PlanAsk;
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
  const key = KEY;
  const send = () => fetch(at, { method: "POST", headers: { "Content-Type": "application/json", apikey: key }, body: JSON.stringify(said), signal: AbortSignal.timeout(35_000) }).catch(() => null);
  const t0 = Date.now();
  let r = await send();
  // The models are sometimes overloaded for a moment: one more try, unless it already took long.
  if (r?.status === 502 && Date.now() - t0 < 8000) {
    await new Promise((go) => setTimeout(go, 900));
    r = await send();
  }
  if (!r?.ok) throw new GuideError(r?.status === 503 ? "off" : r?.status === 429 ? "rate" : "failed");
  return readReply(await r.json(), places, today);
}

export function readReply(j: Record<string, unknown>, places: PlaceRow[], today: string): Reply {
  const patch: Partial<Wishes> = {};
  for (const k of ["driveMin", "regions", "avoid", "level", "minMin", "maxMin", "likes", "loop", "kids", "dogs", "noHeights"] as const) if (j[k] != null) Object.assign(patch, { [k]: j[k] });
  // Every region is the same as none.
  if ((patch.regions?.length ?? 0) > 7) delete patch.regions;
  for (const k of ["regions", "avoid"] as const) if (patch[k] && !patch[k].length) delete patch[k];
  if (typeof j.day === "string" && (j.day === "any" || (j.day >= today && !Number.isNaN(Date.parse(j.day))))) patch.day = j.day;
  const out: Reply = { patch, clear: (j.clear as (keyof Wishes)[]) ?? [], heard: j.heard as string, say: j.say as string, act: j.act as Reply["act"], about: j.about as string, here: j.here === true };
  const plan: PlanAsk = {};
  if (typeof j.planTrail === "string") plan.trail = j.planTrail;
  if (typeof j.planDays === "number" && j.planDays >= 1) plan.days = j.planDays;
  if (typeof j.planHours === "number" && j.planHours >= 1) plan.hours = j.planHours;
  if (typeof j.planFrom === "string") plan.from = j.planFrom;
  if (typeof j.planTo === "string") plan.to = j.planTo;
  if (typeof j.planBack === "boolean") plan.back = j.planBack;
  if (Object.keys(plan).length) out.plan = plan;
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
  Object.assign(out, patch);
  if (patch.level && patch.anyLevel == null) delete out.anyLevel;
  // Refusals add up, until the same place is asked for by name.
  const had = clear.includes("avoid") ? [] : (w.avoid ?? []);
  const avoid = [...new Set([...had, ...(patch.avoid ?? [])])].filter((r) => patch.avoid?.includes(r) || !patch.regions?.includes(r));
  if (avoid.length) out.avoid = avoid;
  else delete out.avoid;
  if (patch.avoid && out.regions) {
    out.regions = out.regions.filter((r) => !patch.avoid!.includes(r));
    if (!out.regions.length) delete out.regions;
  }
  return out;
}
