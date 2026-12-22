"use client";
import { computeAchievements } from "./achievements";
import { type Progress, segmentRegion } from "./data";
import { segmentKm } from "./rewards";
import { sb, syncStats } from "./social";
import { actions, cleanActivities, cleanDeleted, getState } from "./store";
import type { Activity, Region, Trail } from "./types";

/**
 * Private journal backup. The journal lives on the device; when signed in, a copy is kept in the owner's own
 * row (table `journals`, readable only by them). Photos and GPS tracks are not uploaded.
 */
export interface Journal {
  activities: Activity[];
  deleted: Record<string, number>;
}

/** Newest version of each hike wins; a deletion wins over any version older than it. */
export function mergeJournals(a: Journal, b: Journal): Journal {
  const deleted: Record<string, number> = { ...a.deleted };
  for (const [id, at] of Object.entries(b.deleted)) deleted[id] = Math.max(deleted[id] ?? 0, at);
  const m = new Map<string, Activity>();
  for (const x of [...a.activities, ...b.activities]) {
    const y = m.get(x.id);
    if (!y) m.set(x.id, x);
    else {
      const [win, lose] = (x.updatedAt ?? 0) > (y.updatedAt ?? 0) ? [x, y] : [y, x];
      m.set(x.id, { ...win, track: win.track ?? lose.track }); // the backup carries no tracks
    }
  }
  const activities = [...m.values()].filter((x) => !(deleted[x.id] >= (x.updatedAt ?? 0))).sort((x, y) => (x.createdAt ?? 0) - (y.createdAt ?? 0));
  return { activities, deleted };
}

const slim = (j: Journal): Journal => ({ activities: j.activities.map((x) => ({ ...x, track: null })), deleted: j.deleted });
const local = (): Journal => ({ activities: getState().activities, deleted: getState().deleted ?? {} });

const OWNER = "ebh:journal-owner";
/** The journal of someone who used this device before, kept until they sign in here again. */
const keep = (id: string) => `ebh:journal-kept:${id}`;
let pushed = "";

function kept(id: string): Journal {
  try {
    const j = JSON.parse(localStorage.getItem(keep(id)) ?? "null") as Partial<Journal> | null;
    return { activities: cleanActivities(j?.activities), deleted: cleanDeleted(j?.deleted) };
  } catch {
    return { activities: [], deleted: {} };
  }
}

/** Pull, merge, and write back what changed. Returns false when the network or the server said no. */
export async function syncJournal(userId: string): Promise<boolean> {
  const c = sb();
  if (!c) return false;
  const { data, error } = await c.from("journals").select("data").eq("user_id", userId).maybeSingle();
  if (error) return false;
  const raw = (data?.data ?? {}) as Partial<Journal>;
  const remote: Journal = { activities: cleanActivities(raw.activities), deleted: cleanDeleted(raw.deleted) };
  // Someone else's journal on a shared device is not mixed into this account. It is set aside, not dropped:
  // it may hold hikes that never reached their backup.
  const owner = localStorage.getItem(OWNER);
  const other = owner && owner !== userId;
  if (other && local().activities.length) localStorage.setItem(keep(owner), JSON.stringify(local()));
  const mine = other ? kept(userId) : local();
  const merged = mergeJournals(mine, remote);
  if (JSON.stringify(merged) !== JSON.stringify(local())) actions.setJournal(merged.activities, merged.deleted);
  localStorage.setItem(OWNER, userId);
  if (other) localStorage.removeItem(keep(userId));
  const next = JSON.stringify(slim(merged));
  const mark = userId + next;
  if (mark === pushed || next === JSON.stringify(slim(remote))) return true;
  const { error: e2 } = await c.from("journals").upsert({ user_id: userId, data: JSON.parse(next), updated_at: new Date().toISOString() });
  if (!e2) pushed = mark;
  return !e2;
}

/** Routes and km per region. A trail that crosses several regions counts in each one actually walked. */
export function regionTotals(trails: Trail[], p: Progress): { r: Region; routes: number; km: number }[] {
  const m = new Map<Region, { routes: number; km: number }>();
  for (const t of trails) {
    if (!p.byTrail.get(t.id)?.done) continue;
    const here = new Set<Region>();
    for (const s of t.segments) {
      const r = segmentRegion(s, t);
      if (!r || !p.completedSegments.has(s.id)) continue;
      const v = m.get(r) ?? { routes: 0, km: 0 };
      if (!here.has(r)) v.routes++;
      here.add(r);
      v.km += segmentKm(s, t) ?? 0;
      m.set(r, v);
    }
  }
  return [...m.entries()].map(([r, v]) => ({ r, ...v })).sort((a, b) => b.routes - a.routes || b.km - a.km);
}

/** Publishes totals only: no places, no dates, no journal. */
export function publishStats(trails: Trail[], activities: Activity[], p: Progress) {
  return syncStats({
    total_points: p.totalPoints,
    trails_done: [...p.byTrail.values()].filter((b) => b.done > 0).length,
    segments_done: p.completedSegments.size,
    km: +p.completedKm.toFixed(1),
    achievements: computeAchievements(trails, activities, p).filter((a) => a.earned).map((a) => a.id),
    regions: Object.fromEntries(regionTotals(trails, p).map((x) => [x.r, { routes: x.routes, km: +x.km.toFixed(1) }])),
  });
}
