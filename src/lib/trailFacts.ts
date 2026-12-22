import { trailKm } from "./filters";
import type { Difficulty, Trail } from "./types";

export type Quality = "official" | "geometry" | "estimate";

export function distanceFact(t: Trail): { km: number; q: Quality } | null {
  if (t.official.distanceKm != null) return { km: t.official.distanceKm, q: "official" };
  if (t.computedKm != null) return { km: t.computedKm, q: "geometry" };
  return null;
}

export function gainFact(t: Trail): { m: number; q: Quality } | null {
  if (t.official.elevationGainM != null) return { m: t.official.elevationGainM, q: "official" };
  if (t.gainEstimate != null) return { m: t.gainEstimate, q: "estimate" };
  return null;
}

/**
 * Walking-time estimate (always labelled as one): 4 km/h on the flat plus
 * 10 minutes per 100 m of climb when the climb is known. Null without a distance.
 */
export function walkingMinutes(km: number | null, gainM: number | null): number | null {
  if (km == null || km <= 0) return null;
  return Math.round((km / 4) * 60 + (gainM ? (gainM / 100) * 10 : 0));
}

/** Ladders, pegs and boulders are slow going: a published grade stretches the walking time. */
const TERRAIN_PACE: Record<Difficulty, number> = { easy: 1, moderate: 1.2, difficult: 1.4, "very-difficult": 1.8 };

/** Walking time of a whole route, without long stops. */
export function trailMinutes(t: Trail): number | null {
  const m = walkingMinutes(trailKm(t), gainFact(t)?.m ?? null);
  if (m == null) return null;
  // A trail segment is graded mostly for its length and climb, which are already counted.
  const pace = t.official.difficulty ? TERRAIN_PACE[t.official.difficulty] : 1;
  return Math.round(m * (t.part ? Math.min(pace, 1.15) : pace));
}

export function durationText(t: Trail): string | null {
  if (t.official.durationNote) return t.official.durationNote;
  const km = trailKm(t);
  if (km == null) return null;
  if (!t.part && (t.multiDay || km > 30)) return `כ־${Math.max(2, Math.round(km / 18))} ימי הליכה`;
  const raw = trailMinutes(t);
  if (raw == null) return null;
  const min = Math.round(raw / 15) * 15; // to a quarter hour, before splitting into hours (never "5:60")
  const h = Math.floor(min / 60),
    m = min % 60;
  if (!h) return `כ־${Math.max(15, m)} דק׳`;
  return m ? `כ־${h}:${String(m).padStart(2, "0")} שעות` : `כ־${h} ${h === 1 ? "שעה" : "שעות"}`;
}

/** "כ־3:30 ש׳" style label for an hour estimate. */
export function hoursText(h: number | null | undefined): string | null {
  if (h == null || !(h > 0)) return null;
  if (h > 14) return `${Math.max(2, Math.round(h / 7))} ימים`;
  const min = Math.round(h * 60);
  const hh = Math.floor(min / 60),
    mm = Math.round((min % 60) / 15) * 15;
  if (!hh) return `${Math.max(15, mm)} דק׳`;
  if (mm === 60) return `${hh + 1} ש׳`;
  return mm ? `${hh}:${String(mm).padStart(2, "0")} ש׳` : `${hh} ש׳`;
}

/** "כ־45–60 ימי הליכה" → { num: "45–60", unit: "ימים" }: numbers kept left-to-right, a short unit for compact fact grids. */
export function splitFact(v: string): { num: string; unit: string } {
  const s = v.replace(/^כ־/, "").trim();
  const m = s.match(/^([\d.,:]+(?:\s*[–-]\s*[\d.,:]+)?)\s*(.*)$/);
  if (!m) return { num: s, unit: "" };
  const first = m[2].split(/\s+/)[0] ?? "";
  const unit = /^ימי/.test(first) ? "ימים" : first;
  return { num: m[1].replace(/\s*[–-]\s*/, "–"), unit };
}
