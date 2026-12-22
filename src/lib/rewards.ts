import type { Activity, Difficulty, Segment, Trail } from "./types";

/**
 * מוצ׳ילות — scoring system, version 3.
 *
 *   hours      = walking-time estimate, the same for everyone:
 *                km / 4 km/h + 10 min per 100 m of climb
 *   base       = km × 5 + hours × 6 + gain_m / 50
 *   multiplier = terrain/difficulty: קל 1.00 · בינוני 1.15 · קשה 1.35 · למיטיבי לכת 1.55
 *   total      = round(base × multiplier)
 *
 * Why these weights: distance, time and climb are correlated, so each term is kept
 * small. On flat ground a km is worth 5 + 1.5 = 6.5; every 100 m of climb adds
 * 2 (direct) + 1 (through time) = 3, so a steep 20 km day outscores a flat 20 km
 * walk by the climb, and the difficulty multiplier separates technical terrain.
 * The time term uses the estimate, never the user's recorded time, so walking
 * slower earns nothing. Nothing rewards speed, weather or risk.
 *
 * Missing data is scored conservatively (difficulty unknown → 1.00, climb unknown
 * → 0) and the result is flagged `provisional`. Each award stores its inputs and
 * the model version; an award recorded on an activity is honoured as recorded.
 * Only the first completion of a segment earns backpacks; repeats are journal-only.
 */
export const SCORING_VERSION = 3;

export const DIFFICULTY_MULTIPLIER: Record<Difficulty, number> = {
  easy: 1.0,
  moderate: 1.15,
  difficult: 1.35,
  "very-difficult": 1.55,
};

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: "קל",
  moderate: "בינוני",
  difficult: "קשה",
  "very-difficult": "למיטיבי לכת",
};

/** Consistent walking-time estimate used for scoring and display. */
export function estimateHours(km: number, gainM: number | null): number {
  return km / 4 + (gainM && gainM > 0 ? gainM / 600 : 0);
}

/**
 * Segment length: official, else measured on its geometry, else (when only the
 * trail total is published) an even share of what remains of the trail total.
 */
export function segmentKm(seg: Segment, trail?: Trail): number | null {
  const own = seg.officialKm ?? seg.computedKm ?? null;
  if (own != null || !trail) return own;
  const total = trail.official.distanceKm ?? trail.computedKm ?? null;
  if (total == null) return null;
  const known = trail.segments.reduce((a, s) => a + (s.officialKm ?? s.computedKm ?? 0), 0);
  const unknown = trail.segments.filter((s) => (s.officialKm ?? s.computedKm) == null).length;
  return unknown ? Math.max(0, +((total - known) / unknown).toFixed(1)) : null;
}

export function segmentDifficulty(seg: Segment, trail?: Trail): Difficulty | null {
  if (seg.difficulty) return seg.difficulty;
  // A whole-trail segment inherits the trail's official difficulty.
  if (trail && trail.segments.length === 1) return trail.official.difficulty ?? null;
  return null;
}

export function segmentElevationGain(seg: Segment, trail?: Trail): number | null {
  if (trail && trail.segments.length === 1) return trail.official.elevationGainM ?? trail.gainEstimate ?? null;
  return seg.hgt?.gain ?? null;
}

export function scoreFor(seg: Segment, trail: Trail): RewardBreakdown {
  return scoreSegment(segmentKm(seg, trail), segmentDifficulty(seg, trail), segmentElevationGain(seg, trail));
}

/** Backpacks still available on a trail (segments not yet completed). */
export function potentialPoints(trail: Trail, completed: Set<string>): number {
  return trail.segments.filter((s) => !completed.has(s.id)).reduce((a, s) => a + scoreFor(s, trail).total, 0);
}

/** Full value of a trail if every segment is completed. */
export function trailValue(trail: Trail): number {
  return trail.segments.reduce((a, s) => a + scoreFor(s, trail).total, 0);
}

export interface RewardBreakdown {
  km: number;
  gainM: number;
  hours: number;
  difficulty: Difficulty | null;
  base: number;
  multiplier: number;
  total: number;
  /** true when difficulty or climb was unknown and a conservative value was used */
  provisional: boolean;
  version: number;
}

export function scoreSegment(km: number | null, difficulty: Difficulty | null, gainM: number | null): RewardBreakdown {
  const k = Math.max(0, km ?? 0);
  const g = gainM && gainM > 0 ? gainM : 0;
  const hours = estimateHours(k, g);
  const base = k * 5 + hours * 6 + g / 50;
  const multiplier = difficulty ? DIFFICULTY_MULTIPLIER[difficulty] : 1.0;
  return {
    km: +k.toFixed(2),
    gainM: Math.round(g),
    hours: +hours.toFixed(2),
    difficulty,
    base: +base.toFixed(2),
    multiplier,
    total: k > 0 ? Math.round(base * multiplier) : 0,
    provisional: k > 0 && (!difficulty || gainM == null),
    version: SCORING_VERSION,
  };
}

export interface RewardTx {
  segmentId: string;
  trailId: string;
  activityId: string;
  date: string;
  points: number;
  breakdown: RewardBreakdown;
  version: number;
}

export interface SegmentIndexEntry {
  seg: Segment;
  trail: Trail;
  /** Set for a record of a whole trail from before it was divided: walking it means walking all of these. */
  all?: Segment[];
}

export function sortActivities(acts: Activity[]): Activity[] {
  return [...acts].sort((a, b) => (a.date === b.date ? a.createdAt - b.createdAt : a.date < b.date ? -1 : 1));
}

/**
 * Replays the journal chronologically and grants a reward only for the first
 * completion of each segment. Editing or deleting an activity simply changes
 * the replay, so the ledger is always consistent and can never double-count.
 */
export function buildLedger(acts: Activity[], index: Map<string, SegmentIndexEntry>): RewardTx[] {
  const seen = new Set<string>();
  const ledger: RewardTx[] = [];
  for (const a of sortActivities(acts)) {
    for (const raw of a.segmentIds) {
      const entry = index.get(raw);
      if (!entry) {
        // The route is no longer offered. What was earned on it when it was saved stays earned.
        const old = a.awards?.find((w) => w.segmentId === raw)?.breakdown;
        if (!old || seen.has(raw)) continue;
        seen.add(raw);
        ledger.push({ segmentId: raw, trailId: raw, activityId: a.id, date: a.date, points: old.total, breakdown: old, version: old.version });
        continue;
      }
      if (entry.all) {
        // What was earned for the whole trail stays as it was, spread over its segments by length.
        const left = entry.all.filter((s) => !seen.has(s.id));
        const old = a.awards?.find((w) => w.segmentId === raw)?.breakdown;
        const km = entry.all.reduce((x, s) => x + (segmentKm(s, entry.trail) ?? 0), 0) || 1;
        let given = 0;
        left.forEach((s, i) => {
          seen.add(s.id);
          const own = scoreFor(s, entry.trail);
          const share = i === left.length - 1 && left.length === entry.all!.length ? (old?.total ?? 0) - given : Math.round(((old?.total ?? 0) * (segmentKm(s, entry.trail) ?? 0)) / km);
          given += share;
          const br = old ? { ...own, total: share, version: old.version } : own;
          ledger.push({ segmentId: s.id, trailId: entry.trail.id, activityId: a.id, date: a.date, points: br.total, breakdown: br, version: br.version });
        });
        continue;
      }
      const sid = entry.seg.id; // merged duplicates resolve to one canonical segment
      if (seen.has(sid)) continue;
      seen.add(sid);
      // An award recorded when the hike was saved is honoured as recorded (auditable history);
      // otherwise the current model scores it.
      const stored = a.awards?.find((w) => w.segmentId === sid || w.segmentId === raw);
      const br = stored?.breakdown ?? scoreFor(entry.seg, entry.trail);
      ledger.push({
        segmentId: sid,
        trailId: entry.trail.id,
        activityId: a.id,
        date: a.date,
        points: br.total,
        breakdown: br,
        version: br.version,
      });
    }
  }
  return ledger;
}

/** Awards for the segments this activity completes for the first time (stored on save). */
export function awardsFor(segmentIds: string[], completed: Set<string>, index: Map<string, SegmentIndexEntry>): { segmentId: string; breakdown: RewardBreakdown }[] {
  const out: { segmentId: string; breakdown: RewardBreakdown }[] = [];
  for (const raw of segmentIds) {
    const e = index.get(raw);
    if (e?.all) {
      for (const s of e.all) if (!completed.has(s.id) && !out.some((o) => o.segmentId === s.id)) out.push({ segmentId: s.id, breakdown: scoreFor(s, e.trail) });
      continue;
    }
    if (!e || completed.has(e.seg.id) || out.some((o) => o.segmentId === e.seg.id)) continue;
    out.push({ segmentId: e.seg.id, breakdown: scoreFor(e.seg, e.trail) });
  }
  return out;
}
