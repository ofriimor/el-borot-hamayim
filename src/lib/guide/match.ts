/**
 * Picks day routes for a wish list, from the site's own checked data only. Anything said about a route here is a
 * fact from its record, and whatever doesn't fit (or isn't safe that day) is left out rather than explained away.
 */
import { levelOf, trailGrade } from "../difficulty";
import { isDayRoute, isLoop } from "../filters";
import { haversineKm } from "../geo";
import { trailMinutes } from "../trailFacts";
import type { Region, Trail } from "../types";
import { outlook, skyText, type Forecast, type Outlook, type Warnings } from "./weather";
import { HERE, minutesText, type Like, type Wishes } from "./wishes";

/** scripts/compile/traits.py */
export interface Trait {
  w?: string[] | 1;
  v?: string[] | 1;
  h?: string[] | 1;
  c?: string[] | 1;
  f?: number;
  s?: 1;
  r?: number;
}
export type Traits = Record<string, Trait>;

export interface Pick {
  t: Trail;
  score: number;
  driveMin: number | null;
  minutes: number;
  why: string[];
  sky: string | null;
  outlook: Outlook | null;
  note: string | null;
}
export interface Matches {
  picks: Pick[];
  /** Fits the wishes, but the weather says no. */
  heldBack: number;
  /** What had to give way because nothing fitted everything. */
  relaxed: "drive" | "time" | "likes" | "both" | null;
}

/** Driving time guessed from the distance: right to about a quarter of the way, so it is always shown as "about". */
export function driveMinutes(from: { lat: number; lon: number }, to: [number, number]): number {
  const km = haversineKm([from.lon, from.lat], to);
  const min = 8 + Math.min(km, 60) + Math.max(0, km - 60) * 0.85;
  return Math.max(10, Math.round(min / 10) * 10);
}

const DESERT: Region[] = ["negev", "arava", "deadsea"];
const SEASON = ["חורף", "חורף", "אביב", "אביב", "אביב", "קיץ", "קיץ", "קיץ", "סתיו", "סתיו", "סתיו", "חורף"];
const HARD_GROUND = /יתד|סולמ|חבל|חשופ|גבהים|מגובה|מטפסים|טיפוס|מסוכ/;
const named = (x: string[] | 1 | undefined) => (Array.isArray(x) ? x : []);

/** How well a route answers one liking, 0 to 1, and the fact that says so. */
function likes(t: Trail, tr: Trait, l: Like): [number, string | null] {
  const list = (x: string[] | 1 | undefined, l1: string, lN: string): [number, string | null] => {
    const n = named(x);
    if (!x) return [0, null];
    return n.length ? [Math.min(1, 0.7 + n.length * 0.1), `${n.length > 1 ? lN : l1}${n.slice(0, 2).join(", ")}`] : [0.6, null];
  };
  switch (l) {
    case "water":
      return list(tr.w, "בדרך: ", "בדרך: ");
    case "view": {
      const [s, why] = list(tr.v, "נקודת נוף: ", "נקודות נוף: ");
      return s ? [s, why ?? "עובר בנקודת תצפית"] : [0, null];
    }
    case "history": {
      const [s, why] = list(tr.h, "אתר בדרך: ", "אתרים בדרך: ");
      return [s, why];
    }
    case "cave":
      return list(tr.c, "מערה בדרך: ", "מערות בדרך: ");
    case "shade":
      return (tr.f ?? 0) >= 0.4 ? [tr.f!, tr.f! >= 0.8 ? "כמעט כולו ביער" : "חלק גדול ממנו ביער"] : [0, null];
    case "desert":
      return t.region && DESERT.includes(t.region) ? [1, "נוף מדברי"] : [0, null];
    case "sea":
      return tr.s ? [1, "על קו הים"] : [0, null];
  }
}

export interface World {
  trails: Trail[];
  traits: Traits;
  forecast: Forecast | null;
  warnings: Warnings | null;
  today: string;
  done?: Set<string>;
  loved?: Set<string>;
}

export function match(w: Wishes, world: World): Matches {
  const tries: [Matches["relaxed"], Wishes][] = [
    [null, w],
    ["likes", { ...w, likes: [] }],
    ["time", { ...w, likes: [], maxMin: w.maxMin ? Math.round(w.maxMin * 1.5) : w.maxMin, minMin: undefined }],
    ["drive", { ...w, likes: [], driveMin: w.driveMin ? Math.round(w.driveMin * 1.5) : w.driveMin }],
    // Better the nearest thing that fits than nothing at all. Level, children, a dog, heights, a named region and a refused one never give way.
    ...(w.driveMin ? [["drive", { ...w, likes: [], driveMin: 0 }] as [Matches["relaxed"], Wishes]] : []),
    [w.driveMin ? "both" : "time", { ...w, likes: [], driveMin: 0, maxMin: w.maxMin ? w.maxMin * 2 : w.maxMin, minMin: undefined }],
  ];
  let held = 0;
  for (const [relaxed, wish] of tries) {
    const { picks, heldBack } = rank(wish, world);
    held = Math.max(held, heldBack);
    if (picks.length) {
      if (wish.driveMin === 0 && w.driveMin) picks.sort((a, b) => (a.driveMin ?? 0) - (b.driveMin ?? 0));
      return { picks, heldBack: held, relaxed };
    }
  }
  return { picks: [], heldBack: held, relaxed: null };
}

function rank(w: Wishes, world: World): { picks: Pick[]; heldBack: number } {
  const { today } = world;
  const day = w.day && w.day !== "any" ? w.day : null;
  const season = SEASON[Number((day ?? today).slice(5, 7)) - 1];
  const out: Pick[] = [];
  let heldBack = 0;

  for (const t of world.trails) {
    if (!isDayRoute(t)) continue;
    const c = t.start ?? t.center;
    const minutes = trailMinutes(t);
    const grade = trailGrade(t)?.to;
    if (!c || !minutes || !grade) continue;
    const tr = world.traits[t.id.replace(/^osm-/, "")] ?? {};
    const safety = t.safety ?? "";
    const why: string[] = [];
    let score = 0;

    if (w.regions?.length && !w.regions.includes(t.region!)) continue;
    if (w.avoid?.includes(t.region!) || w.skip?.includes(t.id) || w.away?.some((p) => driveMinutes(p, c) <= 30)) continue;
    if (w.near && driveMinutes(w.near, c) > 40) continue;
    const drive = w.place ? driveMinutes(w.place, c) : null;
    if (drive != null && w.driveMin && drive > w.driveMin) continue;

    if (w.kids) {
      if (grade !== "easy" || HARD_GROUND.test(safety) || /תלול/.test(safety) || minutes > (w.maxMin || 150)) continue;
    } else if (w.level) {
      const gap = levelOf(w.level) - levelOf(grade);
      if (gap < (w.anyLevel ? -1 : 0) || gap > 1) continue;
      score += gap === 0 ? 3 : w.anyLevel ? 1.5 : 0.5;
    }
    if (w.noHeights && HARD_GROUND.test(safety)) continue;
    if (w.dogs && !t.dogs) continue;
    if (w.loop != null && isLoop(t) !== w.loop) continue;

    if (w.maxMin && minutes > w.maxMin * 1.05) continue;
    if (w.minMin && minutes < w.minMin * 0.9) continue;
    if (w.maxMin) score += Math.min(1, minutes / (w.maxMin * 0.7));

    // Army ground needs coordination on any day, which nobody here can promise: never suggested.
    if (/שטח אש|שטחי אש|שטח אימונים|שטחי אימונים/.test(safety)) continue;

    const s = t.official.seasons;
    if (s && !s.includes("כל השנה")) {
      if (!s.includes(season as never)) continue;
      score += 0.5;
    }

    if (w.likes?.length) {
      let sum = 0;
      for (const l of w.likes) {
        const [v, y] = likes(t, tr, l);
        sum += v;
        if (y) why.push(y);
      }
      if (!sum) continue;
      score += (sum / w.likes.length) * 4;
    } else {
      // Nothing special was asked: what makes a walk worth the drive.
      for (const l of ["view", "water", "history"] as Like[]) {
        const [v, y] = likes(t, tr, l);
        score += v * 0.7;
        if (y && why.length < 2) why.push(y);
      }
    }

    // Tarmac and city streets are not what people mean by a hike.
    if (/חיפה|טיילת|רעננה|אוניברסיטת|הדסה/.test(t.nameHe)) score -= 1.5;
    if (t.official.difficulty) score += 0.6; // walked and described by others, not only mapped
    if (t.partial) score -= 1;
    if (world.done?.has(`${t.id}-1`)) score -= 3;
    if (world.loved?.has(t.id)) score += 0.8;
    if (drive != null) score -= drive / 150;

    let o: Outlook | null = null;
    if (day) {
      o = outlook(t, tr, day, world.forecast, world.warnings);
      if (o.stop) {
        heldBack++;
        continue;
      }
      if (o.hot) {
        if ((tr.f ?? 0) < 0.4 && !tr.w && minutes > 120) continue; // open ground in the heat
        score -= 1;
      }
      if (o.row) score -= Math.min(2, o.row[2] / 4);
    }
    out.push({ t, score, driveMin: drive, minutes, why: why.slice(0, 2), sky: o?.row ? skyText(o.row) : null, outlook: o, note: safety || null });
  }

  out.sort((a, b) => b.score - a.score || a.t.id.localeCompare(b.t.id));
  // Neighbours and versions of the same walk don't crowd out other ideas: they wait for "more".
  const first: Pick[] = [],
    later: Pick[] = [];
  for (const p of out) {
    const near = first.some((q) => q.t.variants?.includes(p.t.id) || haversineKm((q.t.center ?? q.t.start)!, (p.t.center ?? p.t.start)!) < 4);
    (near || first.length >= 12 ? later : first).push(p);
  }
  return { picks: [...first, ...later].slice(0, 30), heldBack };
}

/** "כ־50 דק׳ נסיעה מכפר יונה" */
export function driveText(p: Pick, w: Wishes) {
  if (p.driveMin == null || !w.place) return null;
  const m = p.driveMin;
  const t = m === 60 ? "כשעה" : m === 120 ? "כשעתיים" : `כ־${minutesText(m)}`;
  return `${t} נסיעה ${w.place.name === HERE ? "מכאן" : `מ${w.place.name}`}`;
}

