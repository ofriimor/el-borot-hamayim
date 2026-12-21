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

export function computeAchievements(trails: Trail[], _acts: Activity[], p: Progress): Achievement[] {
  const golan = trails.find((t) => t.id === "golan-trail");
  const carmelIds = new Set(trails.filter((t) => /כרמל/.test(t.nameHe)).map((t) => t.id));
  const north = new Set<Region>(["golan", "galilee"]);
  const south = new Set<Region>(["negev", "arava"]);
  const regionOf = new Map(trails.map((t) => [t.id, t.region]));
  const visited = [...p.regionsVisited].filter((r) => r !== "national");
  const regionsInData = new Set(trails.map((t) => t.region).filter((r): r is Region => !!r && r !== "national"));
  const trailsDone = p.completedTrails.length;
  const carmelDone = new Set(p.ledger.filter((tx) => carmelIds.has(tx.trailId)).map((tx) => tx.trailId)).size;
  const golanB = golan ? p.byTrail.get(golan.id) : undefined;
  const hasN = p.ledger.some((tx) => north.has(regionOf.get(tx.trailId) as Region));
  const hasS = p.ledger.some((tx) => south.has(regionOf.get(tx.trailId) as Region));

  const km = (target: number, id: string, title: string): Achievement => ({
    id,
    title,
    requirement: `${target} ק״מ של מסלולים ומקטעים שונים`,
    current: Math.floor(p.completedKm),
    target,
    unit: "ק״מ",
    earned: p.completedKm >= target,
    progress: pct(p.completedKm, target),
    date: crossing(p, target, (a, tx) => a + tx.breakdown.km),
  });
  const packs = (target: number, id: string, title: string): Achievement => ({
    id,
    title,
    requirement: `לצבור ${target.toLocaleString("he-IL")} מוצ׳ילות`,
    current: p.totalPoints,
    target,
    unit: "מוצ׳ילות",
    earned: p.totalPoints >= target,
    progress: pct(p.totalPoints, target),
    date: crossing(p, target, (a, tx) => a + tx.points),
  });

  return [
    { id: "first", title: "הצעד הראשון", requirement: "להשלים מסלול או מקטע ראשון", current: Math.min(1, p.ledger.length), target: 1, unit: "", earned: p.ledger.length > 0, progress: pct(p.ledger.length, 1), date: p.ledger[0]?.date },
    km(10, "km10", "עשרה קילומטרים ראשונים"),
    packs(100, "p100", "מאה מוצ׳ילות"),
    { id: "trail1", title: "שביל שהושלם", requirement: "להשלים מסלול שלם, כל המקטעים שלו", current: Math.min(1, trailsDone), target: 1, unit: "", earned: trailsDone >= 1, progress: pct(trailsDone, 1) },
    km(100, "km100", "מאה קילומטרים בארץ"),
    packs(500, "p500", "חמש מאות מוצ׳ילות"),
    { id: "carmel", title: "חוקרי הכרמל", requirement: "שלושה מסלולים שונים בכרמל", current: Math.min(3, carmelDone), target: 3, unit: "מסלולים", earned: carmelDone >= 3, progress: pct(carmelDone, 3) },
    { id: "north-south", title: "מהחרמון ועד המדבר", requirement: "מסלול אחד לפחות בצפון (גולן או גליל) ואחד בנגב או בערבה", current: Number(hasN) + Number(hasS), target: 2, unit: "", earned: hasN && hasS, progress: (Number(hasN) + Number(hasS)) / 2 },
    {
      id: "golan",
      title: "מגלי הגולן",
      requirement: golan ? `כל ${golan.segments.length} המקטעים של שביל הגולן` : "שביל הגולן",
      current: golanB?.done ?? 0,
      target: golanB?.total ?? 13,
      unit: "מקטעים",
      earned: !!golanB && golanB.total > 0 && golanB.done === golanB.total,
      progress: golanB ? pct(golanB.done, golanB.total) : 0,
      date: golan && golanB && golanB.done === golanB.total ? golan.segments.map((s) => p.firstCompletion.get(s.id)?.date).filter(Boolean).sort().pop() : undefined,
    },
    { id: "regions", title: "בכל אזורי הארץ", requirement: `מסלול לפחות בכל אחד מ־${regionsInData.size} האזורים`, current: visited.length, target: regionsInData.size, unit: "אזורים", earned: regionsInData.size > 0 && visited.length >= regionsInData.size, progress: pct(visited.length, regionsInData.size) },
    packs(1000, "p1000", "אלף מוצ׳ילות"),
    km(500, "km500", "חמש מאות קילומטרים"),
  ];
}

/** The closest milestone not yet reached (highest progress first). */
export function nextMilestone(list: Achievement[]): Achievement | null {
  return list.filter((a) => !a.earned).sort((a, b) => b.progress - a.progress)[0] ?? null;
}
