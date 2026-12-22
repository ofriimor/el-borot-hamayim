import type { Activity, Region, Trail } from "./types";
import type { Progress } from "./data";
import { segmentElevationGain } from "./rewards";

/**
 * Achievements. Every one has a measurable rule, shown as `requirement`, with the
 * current value and target so progress is exact. Dates come from the reward ledger
 * (the first completion that crossed the line). Nothing rewards streaks or daily visits.
 */
export interface Achievement {
  id: string;
  /** 0..5: its place on screen */
  slot: number;
  /** What is counted, and with it the picture */
  rule: Rule;
  /** The light in the picture: morning first, a starry night last */
  hour: number;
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

/** How many achievements are on screen at once. */
export const STAGE = 6;

export type Rule = "walks" | "routes" | "km" | "trails" | "regions" | "climb" | "points";

/**
 * Achievements come six at a time, always in the same six places and colours. Finishing all six opens the
 * next, harder six. Every target can be reached with what is in the catalogue (tests/achievements.test.ts).
 */
const STAGES: [id: string, rule: Rule, target: number, title: string, requirement: string][][] = [
  [
    ["first", "walks", 1, "הצעד הראשון", "להשלים מסלול או מקטע ראשון"],
    ["routes5", "routes", 5, "חמישה מסלולים", "לטייל בחמישה מסלולים שונים"],
    ["km50", "km", 50, "50 קילומטרים", "50 ק״מ של מסלולים ומקטעים שונים"],
    ["trail1", "trails", 1, "שביל שלם", "להשלים שביל ארוך מקצה לקצה"],
    ["regions3", "regions", 3, "שלושה אזורים", "לטייל בשלושה אזורים שונים בארץ"],
    ["p1000", "points", 1000, "אלף מוצ׳ילות", "לצבור 1,000 מוצ׳ילות"],
  ],
  [
    ["walks15", "walks", 15, "תפסנו קצב", "להשלים 15 מסלולים ומקטעים"],
    ["routes12", "routes", 12, "תריסר מסלולים", "לטייל ב־12 מסלולים שונים"],
    ["km150", "km", 150, "150 קילומטרים", "150 ק״מ של מסלולים ומקטעים שונים"],
    ["trail2", "trails", 2, "שני שבילים", "להשלים שני שבילים ארוכים"],
    ["regions5", "regions", 5, "חמישה אזורים", "לטייל בחמישה אזורים שונים בארץ"],
    ["p2500", "points", 2500, "התרמיל מתמלא", "לצבור 2,500 מוצ׳ילות"],
  ],
  [
    ["walks40", "walks", 40, "ארבעים יציאות", "להשלים 40 מסלולים ומקטעים"],
    ["routes25", "routes", 25, "25 מסלולים", "לטייל ב־25 מסלולים שונים"],
    ["km400", "km", 400, "400 קילומטרים", "400 ק״מ של מסלולים ומקטעים שונים"],
    ["trail4", "trails", 4, "ארבעה שבילים", "להשלים ארבעה שבילים ארוכים"],
    ["regions7", "regions", 7, "כל הארץ", "לטייל בכל שבעת האזורים"],
    ["p6000", "points", 6000, "תרמיל כבד", "לצבור 6,000 מוצ׳ילות"],
  ],
  [
    ["walks80", "walks", 80, "שמונים יציאות", "להשלים 80 מסלולים ומקטעים"],
    ["routes50", "routes", 50, "50 מסלולים", "לטייל ב־50 מסלולים שונים"],
    ["km800", "km", 800, "800 קילומטרים", "800 ק״מ של מסלולים ומקטעים שונים"],
    ["trail7", "trails", 7, "שבעה שבילים", "להשלים שבעה שבילים ארוכים"],
    ["climb8848", "climb", 8848, "גובה האוורסט", "לטפס 8,848 מטרים בסך הכול"],
    ["p10000", "points", 10000, "עשרת אלפים", "לצבור 10,000 מוצ׳ילות"],
  ],
  [
    ["walks150", "walks", 150, "150 יציאות", "להשלים 150 מסלולים ומקטעים"],
    ["routes100", "routes", 100, "מאה מסלולים", "לטייל ב־100 מסלולים שונים"],
    ["km1500", "km", 1500, "1,500 קילומטרים", "1,500 ק״מ של מסלולים ומקטעים שונים"],
    ["trail10", "trails", 10, "עשרה שבילים", "להשלים עשרה שבילים ארוכים"],
    ["climb20000", "climb", 20000, "20 קילומטר למעלה", "לטפס 20,000 מטרים בסך הכול"],
    ["p18000", "points", 18000, "אגדת שבילים", "לצבור 18,000 מוצ׳ילות"],
  ],
];
const UNIT: Record<Rule, string> = { walks: "טיולים", routes: "מסלולים", km: "ק״מ", trails: "שבילים", regions: "אזורים", climb: "מ׳ עלייה", points: "מוצ׳ילות" };
export const STAGE_COUNT = STAGES.length;

/** Every stage, open or not. Use `openStages` for what the user may see. */
export function allStages(trails: Trail[], p: Progress): Achievement[][] {
  const long = new Set(trails.filter((t) => t.kind !== "local").map((t) => t.id));
  const byId = new Map(trails.map((t) => [t.id, t]));
  const firstOf = (key: (tx: Progress["ledger"][number]) => string | undefined) => {
    const seen = new Set<string>();
    return (acc: number, tx: Progress["ledger"][number]) => {
      const k = key(tx);
      if (!k || seen.has(k)) return acc;
      seen.add(k);
      return acc + 1;
    };
  };
  const climbOf = (tx: Progress["ledger"][number]) => {
    const t = byId.get(tx.trailId);
    const s = t?.segments.find((x) => x.id === tx.segmentId);
    return t && s ? (segmentElevationGain(s, t) ?? 0) : 0;
  };
  const now: Record<Rule, number> = {
    walks: p.ledger.length,
    routes: [...p.byTrail.values()].filter((b) => b.done > 0).length,
    km: p.completedKm,
    trails: p.completedTrails.filter((t) => long.has(t.id)).length,
    regions: [...p.regionsVisited].filter((r: Region) => r !== "national").length,
    climb: p.ledger.reduce((a, tx) => a + climbOf(tx), 0),
    points: p.totalPoints,
  };
  const date = (rule: Rule, target: number) => {
    if (now[rule] < target) return undefined;
    if (rule === "walks") return p.ledger[target - 1]?.date;
    if (rule === "routes") return crossing(p, target, firstOf((tx) => tx.trailId));
    if (rule === "km") return crossing(p, target, (a, tx) => a + tx.breakdown.km);
    if (rule === "climb") return crossing(p, target, (a, tx) => a + climbOf(tx));
    if (rule === "points") return crossing(p, target, (a, tx) => a + tx.points);
    return undefined;
  };
  return STAGES.map((six, hour) =>
    six.map(([id, rule, target, title, requirement], slot) => ({
      id,
      slot,
      rule,
      hour,
      title,
      requirement,
      current: Math.min(target, Math.floor(now[rule])),
      target,
      unit: UNIT[rule],
      earned: now[rule] >= target,
      progress: pct(now[rule], target),
      date: date(rule, target),
    })),
  );
}

/** The finished stages and the one in progress. Later ones stay a surprise. */
export function openStages(trails: Trail[], p: Progress): Achievement[][] {
  const all = allStages(trails, p);
  const cur = all.findIndex((six) => six.some((a) => !a.earned));
  return cur < 0 ? all : all.slice(0, cur + 1);
}

/** Everything the user can see so far, in order. */
export const computeAchievements = (trails: Trail[], _acts: Activity[], p: Progress): Achievement[] => openStages(trails, p).flat();

/** A friend's six: the stage they are on, or the last one they finished if nothing in the next is earned yet. */
export function friendMedals(ids: string[]): Achievement[] {
  const blank = allStages([], { ledger: [], totalPoints: 0, completedSegments: new Set(), firstCompletion: new Map(), byTrail: new Map(), completedTrails: [], completedKm: 0, regionsVisited: new Set() });
  const got = blank.map((six) => six.filter((a) => ids.includes(a.id)).map((a) => ({ ...a, earned: true, progress: 1 })));
  return got.filter((six) => six.length).at(-1) ?? [];
}
