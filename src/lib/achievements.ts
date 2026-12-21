import type { Activity, Region, Trail } from "./types";
import type { Progress } from "./data";

/**
 * Achievements. Every one has a measurable rule, shown as `requirement`, with the
 * current value and target so progress is exact. Dates come from the reward ledger
 * (the first completion that crossed the line). Nothing rewards streaks or daily visits.
 */
export interface Achievement {
  id: string;
  title: string;
  requirement: string;
  /** current / target, in the unit of the rule */
  current: number;
  target: number;
  unit: string;
  earned: boolean;
  progress: number; // 0..1
  date?: string;
}

const pct = (v: number, of: number) => (of <= 0 ? 0 : Math.max(0, Math.min(1, v / of)));

function crossing(p: Progress, target: number, value: (acc: number, tx: Progress["ledger"][number]) => number) {
  let acc = 0;
  for (const tx of p.ledger) {
    acc = value(acc, tx);
    if (acc >= target) return tx.date;
  }
  return undefined;
}

/** Six achievements — few enough to read at a glance, each with a measurable rule. */
export function computeAchievements(trails: Trail[], _acts: Activity[], p: Progress): Achievement[] {
  const visited = [...p.regionsVisited].filter((r: Region) => r !== "national");
  const longIds = new Set(trails.filter((t) => t.kind !== "local").map((t) => t.id));
  const trailsDone = p.completedTrails.filter((t) => longIds.has(t.id)).length;
  const routesTouched = [...p.byTrail.values()].filter((b) => b.done > 0).length;
  const firstRouteDates = [...new Map(p.ledger.map((tx) => [tx.trailId, tx.date])).values()].sort();

  return [
    { id: "first", title: "הצעד הראשון", requirement: "להשלים מסלול או מקטע ראשון", current: Math.min(1, p.ledger.length), target: 1, unit: "", earned: p.ledger.length > 0, progress: pct(p.ledger.length, 1), date: p.ledger[0]?.date },
    { id: "routes5", title: "חמישה מסלולים", requirement: "לטייל בחמישה מסלולים שונים", current: Math.min(5, routesTouched), target: 5, unit: "מסלולים", earned: routesTouched >= 5, progress: pct(routesTouched, 5), date: firstRouteDates[4] },
    {
      id: "km50",
      title: "50 קילומטרים",
      requirement: "50 ק״מ של מסלולים ומקטעים שונים",
      current: Math.floor(p.completedKm),
      target: 50,
      unit: "ק״מ",
      earned: p.completedKm >= 50,
      progress: pct(p.completedKm, 50),
      date: crossing(p, 50, (a, tx) => a + tx.breakdown.km),
    },
    { id: "trail1", title: "שביל שלם", requirement: "להשלים שביל ארוך מקצה לקצה", current: Math.min(1, trailsDone), target: 1, unit: "", earned: trailsDone >= 1, progress: pct(trailsDone, 1) },
    { id: "regions3", title: "שלושה אזורים", requirement: "לטייל בשלושה אזורים שונים בארץ", current: Math.min(3, visited.length), target: 3, unit: "אזורים", earned: visited.length >= 3, progress: pct(visited.length, 3) },
    {
      id: "p1000",
      title: "אלף מוצ׳ילות",
      requirement: "לצבור 1,000 מוצ׳ילות",
      current: p.totalPoints,
      target: 1000,
      unit: "מוצ׳ילות",
      earned: p.totalPoints >= 1000,
      progress: pct(p.totalPoints, 1000),
      date: crossing(p, 1000, (a, tx) => a + tx.points),
    },
  ];
}

/** The closest milestone not yet reached (highest progress first). */
export function nextMilestone(list: Achievement[]): Achievement | null {
  return list.filter((a) => !a.earned).sort((a, b) => b.progress - a.progress)[0] ?? null;
}
