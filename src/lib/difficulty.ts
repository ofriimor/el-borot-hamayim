import { DIFFICULTY_LABEL } from "./rewards";
import type { Difficulty, Heights, Segment, Trail } from "./types";

/**
 * Route difficulty.
 *
 * A published grade (the trail's official site) always wins. Everything else is graded from effort:
 *
 *   effort km = distance + climb / 100     (the hiking "effort kilometre": 100 m up ≈ 1 km flat)
 *
 *   under 8 → קל · 8–16 → בינוני · 16–25 → קשה · 25 and up → למיטיבי לכת
 *
 * Multi-day routes are graded by an average 15 km day, so length alone doesn't make a flat trail "hard".
 * A short but steep route (over 70 m of climb per km, 200 m or more in all) is never "easy".
 * It measures effort only: exposure, ladders, pools and heat are not in the data, and the app says so.
 */
export const DIFFICULTY_ORDER: Difficulty[] = ["easy", "moderate", "difficult", "very-difficult"];
export const levelOf = (d: Difficulty) => DIFFICULTY_ORDER.indexOf(d) + 1;

export function gradeEffort(km: number | null | undefined, gainM: number | null | undefined, multiDay = false): Difficulty | null {
  if (!km || km <= 0 || gainM == null) return null;
  const day = multiDay ? Math.min(km, 15) : km;
  const effort = day + ((gainM / km) * day) / 100;
  const d: Difficulty = effort < 8 ? "easy" : effort < 16 ? "moderate" : effort < 25 ? "difficult" : "very-difficult";
  return d === "easy" && gainM >= 200 && gainM / km > 70 ? "moderate" : d;
}

export interface Grade {
  /** Easiest and hardest part; equal for a single grade. */
  from: Difficulty;
  to: Difficulty;
  estimate: boolean;
}

export function trailGrade(t: Trail): Grade | null {
  if (t.official.difficulty) return { from: t.official.difficulty, to: t.official.difficulty, estimate: false };
  if (t.segments.length > 1) {
    const g = t.segments.map((s) => segmentGrade(s, t)).filter((x): x is Grade => !!x);
    if (g.length) {
      const l = g.map((x) => levelOf(x.to));
      return { from: DIFFICULTY_ORDER[Math.min(...l) - 1], to: DIFFICULTY_ORDER[Math.max(...l) - 1], estimate: g.some((x) => x.estimate) };
    }
  }
  const km = t.official.distanceKm ?? t.computedKm;
  const d = gradeEffort(km, t.official.elevationGainM ?? t.gainEstimate, (km ?? 0) > 30);
  return d && { from: d, to: d, estimate: true };
}

export function segmentGrade(s: Segment, t: Trail): Grade | null {
  if (s.difficulty) return { from: s.difficulty, to: s.difficulty, estimate: false };
  if (t.segments.length === 1) return trailGrade(t);
  const d = gradeEffort(s.officialKm ?? s.computedKm, s.hgt?.gain);
  return d && { from: d, to: d, estimate: true };
}

export const gradeText = (g: Grade) => (g.from === g.to ? DIFFICULTY_LABEL[g.to] : `${DIFFICULTY_LABEL[g.from]} עד ${DIFFICULTY_LABEL[g.to]}`);

/** Does the route include a part of this grade? (filter) */
export function hasGrade(t: Trail, d: Difficulty): boolean {
  const g = trailGrade(t);
  if (!g) return false;
  return t.segments.length > 1 ? t.segments.some((s) => segmentGrade(s, t)?.to === d) : g.to === d;
}

export const heightsOf = (t: Trail, s?: Segment | null): Heights | null => (s && t.segments.length > 1 ? s.hgt : t.hgt) ?? null;
