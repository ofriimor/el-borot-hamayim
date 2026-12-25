/**
 * Plans a walk of several days: divides a long trail into days, or strings day routes of one area together.
 * Distances, water, nights and forecast come from the site's own records; Naomi only talks about the result.
 */
import { gradeText, trailGrade } from "../difficulty";
import { trailKm } from "../filters";
import { formatKm, haversineKm } from "../geo";
import { norm } from "../search";
import { segmentPath, segmentTrail } from "../segmentTrail";
import { gainFact, hoursText, trailMinutes } from "../trailFacts";
import type { Segment, Trail } from "../types";
import { match, type World as MatchWorld } from "./match";
import { findPlace, type PlaceRow } from "./places";
import { outlook, skyText } from "./weather";
import { addDays, dayText, REGION_SHORT, type Wishes } from "./wishes";

/** scripts/compile/nights.py: by segment id, places to sleep within 2 km of its end; "<trail>-0" is the start of the trail. */
export type Nights = Record<string, { n: string; k: "camp" | "stay"; d: number; w?: 1 }[]>;

/** What was asked of the plan. Kept, so that "make it five days" changes only the days. */
export interface PlanAsk {
  /** Trail id; none for day routes from one base. */
  trail?: string;
  days?: number;
  /** Walking hours a day. */
  hours?: number;
  from?: string;
  to?: string;
  back?: boolean;
}
export interface PlanDay {
  n: number;
  date: string | null;
  title: string;
  /** Page of the day's first segment or route. */
  href: string;
  km: number;
  min: number;
  up: number | null;
  down: number | null;
  grade: string | null;
  /** Mapped taps, km from the day's start. */
  water: number[];
  see: string[];
  camps: string[];
  stays: string[];
  town: string | null;
  sky: string | null;
  stop: boolean;
}
export interface Plan {
  ask: PlanAsk;
  id: string | null;
  name: string;
  days: PlanDay[];
  km: number;
  notes: string[];
  facts: Record<string, string>;
}
export interface PlanWorld extends MatchWorld {
  places: PlaceRow[];
  nights?: Nights;
}

export const isLong = (t: Trail) => t.segments.length > 1;
const TARGET = 360; // minutes of walking in a day, unless asked otherwise
const MOST = 540; // more than this is not offered as a day

/* ---------- reading a request ---------- */
const COUNT: Record<string, number> = { שני: 2, שלושה: 3, שלוש: 3, ארבעה: 4, ארבע: 4, חמישה: 5, חמש: 5, שישה: 6, שש: 6, שבעה: 7, שבע: 7, שמונה: 8, תשעה: 9, תשע: 9, עשרה: 10, עשר: 10 };
export function daysIn(text: string): number | undefined {
  const s = ` ${text.replace(/[,.!?]/g, " ")} `;
  const n = s.match(/(\d{1,2})(?:\s?[-–]\s?\d{1,2})? ?(?:ימים|יום(?= של| הליכה))/)?.[1];
  if (n && +n > 0) return +n;
  const w = s.match(new RegExp(` [בלו]{0,2}-?(${Object.keys(COUNT).join("|")}) ימים`))?.[1];
  if (w) return COUNT[w];
  if (/יומיים/.test(s)) return 2;
  if (/שבועיים/.test(s)) return 14;
  if (/ (ב|ל|של )?שבוע /.test(s) && !/שבוע הבא|השבוע/.test(s)) return 7;
  return undefined;
}
export const PLANNING = /תכנ(ן|ני|נו|ון|ית|ת)|לתכנן|מתכננ|לחלק|תחלקי|חלוקה|לסדר (לי )?(את )?הימים|יומיים|(\d|שלושה|ארבעה|חמישה|שישה|שבעה|כמה|שני) ימים|טרק/;

/** A long trail named in a sentence. */
export function longIn(text: string, trails: Trail[]): Trail | null {
  const q = ` ${norm(text)} `;
  const hits = trails.filter(isLong).flatMap((t) => [t.nameHe, ...(t.alt ?? [])].flatMap((x) => {
    const n = norm(x),
      short = n.replace(/^שביל /, "");
    // "ים אל ים" is enough; "הגולן" is a region.
    return short !== n && short.includes(" ") ? [{ t, n }, { t, n: short }] : [{ t, n }];
  })).filter(({ n }) => n.length > 4 && new RegExp(` [בלמוהש]{0,2}${n} `).test(q));
  return hits.sort((a, b) => b.n.length - a.n.length)[0]?.t ?? null;
}
/** By the name the model gave, which may be a little different. */
export function longNamed(name: string, trails: Trail[]): Trail | null {
  const q = norm(name).replace(/^שביל /, "");
  return longIn(name, trails) ?? trails.filter(isLong).find((t) => q.length > 2 && norm(t.nameHe).replace(/^שביל /, "") === q) ?? null;
}

/* ---------- dividing a trail ---------- */
interface Leg {
  s: Segment;
  t: Trail;
  km: number;
  min: number;
}
/** Which legs to walk each day: days of a like length, ending where one can sleep. */
function divide(legs: Leg[], n: number, night: (i: number) => number): number[][] | null {
  const m = legs.length;
  if (n > m || n < 1) return null;
  const avg = legs.reduce((a, l) => a + l.min, 0) / n;
  const cost = (a: number, b: number) => {
    const min = legs.slice(a, b).reduce((x, l) => x + l.min, 0);
    return ((min - avg) / 60) ** 2 + (min > 480 ? 4 * ((min - 480) / 60) ** 2 : 0) + (b < m ? night(b - 1) : 0);
  };
  const best = Array.from({ length: n + 1 }, () => Array<number>(m + 1).fill(Infinity));
  const cut = Array.from({ length: n + 1 }, () => Array<number>(m + 1).fill(0));
  best[0][0] = 0;
  for (let d = 1; d <= n; d++)
    for (let b = d; b <= m; b++)
      for (let a = d - 1; a < b; a++) {
        const c = best[d - 1][a] + cost(a, b);
        if (c < best[d][b]) {
          best[d][b] = c;
          cut[d][b] = a;
        }
      }
  const out: number[][] = [];
  for (let d = n, b = m; d > 0; d--) {
    const a = cut[d][b];
    out.unshift(Array.from({ length: b - a }, (_, i) => a + i));
    b = a;
  }
  return out;
}
const longest = (legs: Leg[], days: number[][]) => Math.max(...days.map((d) => d.reduce((a, i) => a + legs[i].min, 0)));

/** What there is at a joint of the trail: `e` counts segment ends from the start. */
function sleepAt(t: Trail, e: number, w: PlanWorld) {
  const before = t.segments[e - 1],
    after = t.segments[e];
  const seen = new Map<string, string>();
  const add = (name: string, km: number) => name && !seen.has(norm(name)) && seen.set(norm(name), km < 0.4 ? name : `${name}, ${formatKm(km, 1)} ק״מ משם`);
  for (const [k, n, km] of before?.way ?? []) if (k === "camp" && (before.computedKm ?? 0) - km <= 2) add(n, (before.computedKm ?? 0) - km);
  for (const [k, n, km] of after?.way ?? []) if (k === "camp" && km <= 1.5) add(n, km);
  const more = w.nights?.[e === 0 ? `${t.id}-0` : (before?.id ?? "")] ?? [];
  for (const x of more) if (x.k === "camp") add(x.n, x.d);
  const camps = [...seen.values()].slice(0, 2);
  const stays = more.filter((x) => x.k === "stay").map((x) => x.n).slice(0, 2);
  const p = before ? before.lines.at(-1)?.at(-1) : after?.lines[0]?.[0];
  let town: string | null = null;
  if (p) {
    const near = w.places.map((r) => ({ r, d: haversineKm(p, [r[2], r[1]]) })).filter((x) => x.d <= 4).sort((a, b) => a.d - b.d)[0];
    if (near) town = `${near.r[0].replace(" - יפו", "")}, כ־${formatKm(Math.max(0.5, near.d), 1)} ק״מ בקו אוויר`;
  }
  return { camps, stays, town };
}

/** The segments someone asked for: between two named places, or in one region. */
function stretch(t: Trail, ask: PlanAsk, wishes: Wishes, w: PlanWorld): [number, number] {
  const ends = [t.segments[0].from ?? "", ...t.segments.map((s) => s.to ?? "")];
  const at = (name?: string) => {
    if (!name) return -1;
    const q = norm(name);
    const i = ends.findIndex((e) => e && (norm(e).includes(q) || q.includes(norm(e))));
    if (i >= 0) return i;
    const p = findPlace(w.places, name, true);
    if (!p) return -1;
    const d = ends.map((_, k) => haversineKm([p.lon, p.lat], (k ? t.segments[k - 1].lines.at(-1)!.at(-1)! : t.segments[0].lines[0][0]) as [number, number]));
    const best = d.indexOf(Math.min(...d));
    return d[best] < 10 ? best : -1;
  };
  let a = at(ask.from),
    b = at(ask.to);
  if (a >= 0 && b >= 0 && a !== b) return a < b ? [a, b] : [b, a];
  // Only one end: it is where they start, in the direction they walk.
  if (a >= 0 && a < t.segments.length && !ask.back) return [a, t.segments.length];
  if (a > 0 && ask.back) return [0, a];
  if (b > 0 && !ask.back) return [0, b];
  if (wishes.regions?.length && t.region === "national") {
    let run: [number, number] = [0, 0];
    for (a = 0; a < t.segments.length; a = b + 1) {
      b = a;
      while (b < t.segments.length && wishes.regions.includes(t.segments[b].region!)) b++;
      if (b - a > run[1] - run[0]) run = [a, b];
    }
    if (run[1] > run[0]) return run;
  }
  return [0, t.segments.length];
}

export function planTrail(t: Trail, ask: PlanAsk, wishes: Wishes, w: PlanWorld): Plan {
  const [a, b] = stretch(t, ask, wishes, w);
  let idx = Array.from({ length: b - a }, (_, i) => a + i);
  if (ask.back) idx.reverse();
  const leg = (i: number): Leg => {
    const s = t.segments[i],
      day = segmentTrail(t, s);
    // Walked the other way, the climbs and descents change places.
    const x = ask.back ? { ...day, gainEstimate: s.hgt?.loss ?? null } : day;
    return { s, t: x, km: trailKm(day) ?? 0, min: trailMinutes(x) ?? 0 };
  };
  let legs = idx.map(leg);
  const end = (i: number) => (ask.back ? idx[i] : idx[i] + 1);
  const nights = idx.map((_, i) => {
    const x = sleepAt(t, end(i), w);
    return x.camps.length ? 0 : x.stays.length || x.town ? 0.8 : 2;
  });
  const night = (i: number) => nights[i];
  const sum = legs.reduce((x, l) => x + l.min, 0);
  const target = ask.hours ? Math.min(MOST, Math.max(120, ask.hours * 60)) : TARGET;
  const notes: string[] = [];
  const whole = legs.length === t.segments.length;
  const told = whole ? Number(t.official.durationNote?.match(/\d+/)?.[0] ?? 0) : 0;
  let n = ask.days ?? Math.max(Math.ceil(sum / target - 0.15), ask.hours ? 0 : told);
  if (n > legs.length) {
    if (ask.days) notes.push(`חילקתי ל־${legs.length} ימים, כי השביל מחולק ל־${legs.length} מקטעים. את שאר הימים אפשר להשאיר למנוחה.`);
    n = legs.length;
  }
  n = Math.max(1, n);
  let days = divide(legs, n, night)!;
  // One segment may be a very long day by itself; that is no reason to cut the trail short.
  if (longest(legs, days) > Math.max(MOST, ...legs.map((l) => l.min)) && legs.length > n) {
    // Too much for these days: as much of it as fits, from where they start.
    let k = legs.length;
    while (k > n) {
      k--;
      const part = legs.slice(0, k);
      if (k > n && part.reduce((x, l) => x + l.min, 0) / n > Math.max(target, 390)) continue;
      const d = divide(part, n, night)!;
      if (longest(part, d) <= Math.max(480, target)) {
        days = d;
        break;
      }
      if (k === n) days = d;
    }
    legs = legs.slice(0, k);
    idx = idx.slice(0, k);
    notes.push(`${whole ? "השביל כולו" : "כל הקטע"} לא נכנס ב־${n === 1 ? "יום אחד" : `${n} ימים`} בקצב סביר, אז זה ${ask.back ? "החלק האחרון שלו" : a ? "מה שמספיקים משם" : "החלק הראשון שלו"}. אפשר לבחור נקודת התחלה אחרת.`);
  }
  const start = wishes.day && wishes.day !== "any" ? wishes.day : null;
  const out = days.map((d, k): PlanDay => {
    const mine = d.map((i) => legs[i]);
    const date = start ? addDays(start, k) : null;
    const over = date ? mine.map((l) => outlook(l.t, undefined, date, w.forecast, w.warnings)) : [];
    const row = over.find((o) => o.row)?.row;
    const at = sleepAt(t, end(d[d.length - 1]), w);
    const water: number[] = [],
      see: string[] = [];
    let km = 0;
    for (const l of mine) {
      for (const [kind, name, p] of ask.back ? [...(l.s.way ?? [])].reverse() : (l.s.way ?? [])) {
        const here = Math.round((km + (ask.back ? l.km - p : p)) * 10) / 10;
        if (kind === "water" && !water.some((x) => Math.abs(x - here) < 0.3)) water.push(Math.max(0, here));
        else if (kind !== "camp" && kind !== "water" && name && !see.includes(name)) see.push(name);
      }
      km += l.km;
    }
    const f = mine[0].s,
      z = mine[mine.length - 1].s;
    const grades = mine.flatMap((l) => trailGrade(l.t) ?? []);
    const order = ["easy", "moderate", "difficult", "very-difficult"];
    const top = grades.sort((x, y) => order.indexOf(y.to) - order.indexOf(x.to))[0];
    const add = (k2: "gain" | "loss") => (mine.every((l) => l.s.hgt?.[k2] != null) ? mine.reduce((x, l) => x + (l.s.hgt?.[k2] ?? 0), 0) : null);
    return {
      n: k + 1,
      date,
      title: `${(ask.back ? f.to : f.from) ?? ""} – ${(ask.back ? z.from : z.to) ?? ""}`,
      href: `/trails/${segmentPath(t, f)}`,
      km: Math.round(km * 10) / 10,
      min: mine.reduce((x, l) => x + l.min, 0),
      up: add(ask.back ? "loss" : "gain"),
      down: add(ask.back ? "gain" : "loss"),
      grade: top ? gradeText(top) : null,
      water,
      see: see.slice(0, 4),
      ...(k < days.length - 1 ? at : { camps: [], stays: [], town: null }),
      sky: row ? skyText(row) : null,
      stop: over.some((o) => o.stop),
    };
  });
  if (out.some((d) => d.min > 480)) notes.push("יש כאן יום של יותר מ־8 שעות הליכה. מתאים רק למי שרגילים לזה.");
  if (t.partial?.note) notes.push(t.partial.note);
  if (t.safety) notes.push(t.safety);
  notes.push(...skyNotes(out, start, w));
  const o = t.official;
  const facts: Record<string, string> = { "שם השביל": t.nameHe };
  const fact = (k: string, v: string | null | undefined) => v && (facts[k] = v);
  fact("אורך השביל כולו", `${formatKm(trailKm(t) ?? 0, 0)} ק״מ`);
  fact("משך מקובל לכולו", o.durationNote);
  fact("סימון", o.marking);
  fact("עונות", o.seasons?.join(", "));
  fact("שימו לב", t.safety);
  return { ask: { ...ask, trail: t.id }, id: t.id, name: t.nameHe, days: out, km: Math.round(out.reduce((x, d) => x + d.km, 0)), notes, facts };
}

/** The same trail in shorter days: a day is added until the longest one is really shorter. */
export function planEasier(t: Trail, old: Plan, wishes: Wishes, w: PlanWorld): Plan {
  const was = hardest(old).min;
  let best: Plan | null = null;
  for (let n = old.days.length + 1; n <= t.segments.length; n++) {
    const p = planTrail(t, { ...old.ask, days: n, hours: undefined }, wishes, w);
    if (p.km < old.km - 1 || p.days.length < n) break;
    if (!best || hardest(p).min < hardest(best).min) best = p;
    if (hardest(p).min <= was * 0.9) break;
  }
  if (best && hardest(best).min < was) return best;
  return { ...old, notes: ["אלה כבר הימים הקצרים ביותר שאפשר לפי המקטעים של השביל.", ...old.notes] };
}

/** Several days in one area: a day route for each, not far from one another. */
export function planBase(ask: PlanAsk, wishes: Wishes, w: PlanWorld): Plan | null {
  const n = Math.min(7, ask.days ?? 2);
  const start = wishes.day && wishes.day !== "any" ? wishes.day : null;
  const at = (t: Trail) => (t.center ?? t.start)!;
  const used: Trail[] = [];
  const out: PlanDay[] = [];
  for (let k = 0; k < n; k++) {
    const date = start ? addDays(start, k) : undefined;
    const { picks } = match({ ...wishes, day: date, ...(k ? { driveMin: 0 } : {}) }, w);
    const free = picks.filter((p) => !used.some((u) => u.id === p.t.id || u.variants?.includes(p.t.id) || haversineKm(at(u), at(p.t)) < 3));
    const p = k ? free.find((x) => haversineKm(at(used[0]), at(x.t)) < 35) : free[0];
    if (!p) break;
    used.push(p.t);
    const g = trailGrade(p.t);
    out.push({ n: k + 1, date: date ?? null, title: p.t.nameHe, href: `/trails/${p.t.id}`, km: Math.round((trailKm(p.t) ?? 0) * 10) / 10, min: p.minutes, up: gainFact(p.t)?.m ?? null, down: null, grade: g && gradeText(g), water: [], see: p.why, camps: [], stays: [], town: null, sky: p.sky, stop: false });
  }
  if (!out.length) return null;
  const r = used[0].region;
  const notes = out.length < n ? [`מצאתי באזור הזה ${out.length === 1 ? "מסלול אחד שמתאים" : `${out.length} מסלולים שמתאימים`} למה שביקשתם.`] : [];
  return { ask: { ...ask, trail: undefined }, id: null, name: r ? REGION_SHORT[r] : "טיול של כמה ימים", days: out, km: Math.round(out.reduce((x, d) => x + d.km, 0)), notes: [...notes, ...skyNotes(out, start, w)], facts: { "סוג": "מסלולי יום באזור אחד, עם לינה בבסיס אחד" } };
}

function skyNotes(days: PlanDay[], start: string | null, w: PlanWorld): string[] {
  if (!start) return [];
  const out: string[] = [];
  const bad = days.filter((d) => d.stop).map((d) => d.n);
  if (bad.length) out.push(`אזהרה: ${bad.length === 1 ? `ביום ${bad[0]}` : `בימים ${bad.join(", ")}`} צפוי מזג אוויר מסוכן בקטע הזה. לא יוצאים אליו באותו יום.`);
  if (!w.forecast) out.push("לא הצלחנו לקבל תחזית. בודקים את מזג האוויר לפני היציאה.");
  else if (days.some((d) => !d.sky)) out.push("לחלק מהימים עוד אין תחזית. בודקים שוב לפני היציאה.");
  if (w.forecast && !w.warnings) out.push("לא הצלחנו לבדוק אם יש אזהרות שיטפון. בודקים לפני היציאה.");
  return out;
}

/* ---------- in words, for Naomi ---------- */
export function planFacts(p: Plan, today: string) {
  return {
    ...p.facts,
    "ימים בתוכנית": String(p.days.length),
    "אורך התוכנית": `${p.km} ק״מ`,
    "היום הארוך ביותר": `יום ${hardest(p).n}`,
    ...(p.id
      ? {
          "ימים בלי ברז מסומן": p.days.filter((d) => !d.water.length).map((d) => d.n),
          "לילות בלי חניון מסומן": p.days.slice(0, -1).filter((d) => !d.camps.length).map((d) => d.n),
        }
      : {}),
    "ציוד": packList(p),
    "הערות": p.notes,
    "תוכנית": p.days.slice(0, 16).map((d, i) => {
      const last = i === p.days.length - 1;
      const x: Record<string, string | string[] | number> = { "יום": d.n, "מסלול": d.title, "אורך": `${formatKm(d.km, 1)} ק״מ`, "הליכה": hoursText(d.min / 60) ?? "" };
      if (d.date) x["תאריך"] = dayText(d.date, today);
      if (d.up != null) x["עלייה"] = `${Math.round(d.up)} מטר`;
      if (d.down != null) x["ירידה"] = `${Math.round(d.down)} מטר`;
      if (d.grade) x["קושי"] = d.grade;
      if (p.id) x["ברזי מים מסומנים במפה"] = d.water.length ? d.water.slice(0, 5).map((k) => `אחרי ${formatKm(k, 1)} ק״מ`) : "אין ברז מסומן ביום הזה";
      if (d.see.length) x["בדרך"] = d.see;
      if (p.id && !last) {
        x["לינה"] = d.camps.length ? d.camps : "אין חניון לילה מסומן בסוף היום. לא מקימים אוהל בשטח פתוח, אלא ישנים ביישוב קרוב בתיאום מראש או מסדרים איסוף";
        if (d.stays.length) x["אירוח במיטה ליד"] = d.stays;
        if (d.town) x["יישוב קרוב"] = d.town;
      }
      if (d.sky) x["תחזית"] = d.sky;
      if (d.stop) x["אזהרה"] = "מזג אוויר מסוכן, לא יוצאים ביום הזה";
      return x;
    }),
  };
}

export const hardest = (p: Plan) => [...p.days].sort((a, b) => b.min - a.min)[0];

/** Without the AI: the same plan, said plainly. */
export function planText(p: Plan): string {
  const d = p.days.length;
  const hard = hardest(p);
  return `${p.id ? `חילקתי את ${p.name}` : `הנה תוכנית: ${p.name}`}${p.id ? ` ל־${d === 1 ? "יום אחד" : `${d} ימים`}` : `, ${d === 1 ? "יום אחד" : `${d} ימים`}`}, ${p.km} ק״מ בסך הכול. היום הארוך ביותר הוא יום ${hard.n}, ${hoursText(hard.min / 60)} הליכה.${p.days[0].date ? "" : " מתי יוצאים?"}`;
}
export function sleepText(p: Plan): string {
  if (!p.id) return "זו תוכנית עם בסיס אחד, אז כדאי לבחור מקום לינה באזור ולצאת ממנו כל בוקר. על מקומות פנויים ומחירים אין לי מידע.";
  const nights = p.days.slice(0, -1);
  if (!nights.length) return "זה טיול של יום אחד, בלי לינה.";
  return `${nights.map((d) => `לילה ${d.n}: ${d.camps[0] ?? (d.stays[0] ? `אין חניון מסומן. ליד: ${d.stays[0]}` : d.town ? `אין חניון מסומן. היישוב הקרוב: ${d.town}` : "אין חניון מסומן בקרבת מקום, צריך לתאם מראש")}`).join("\n")}\nלפני שיוצאים מוודאים שהחניון פתוח. בשמורות טבע ישנים רק בחניון מוסדר.`;
}
/** What to take, by the days, the taps and the season. The amounts are common hiking practice, not a record of the trail. */
export function packList(p: Plan): string[] {
  const n = p.days.length;
  const dry = p.days.filter((d) => !d.water.length).map((d) => d.n);
  const m = p.days[0].date ? Number(p.days[0].date.slice(5, 7)) : null;
  const cold = m != null && (m >= 11 || m <= 3),
    hot = m != null && m >= 5 && m <= 9;
  const camp = !!p.id && n > 1;
  return [
    `מים: ${hot ? "5 ליטר" : "לפחות 3 ליטר"} לכל אחד ביום${hot ? "" : ", ובחום או במדבר 5"}, ועוד קצת לבישול.${p.id && dry.length ? ` ${dry.length === 1 ? `ביום ${dry[0]}` : `בימים ${dry.join(", ")}`} אין ברז מסומן בדרך, אז ממלאים הכול לפני כן.` : ""}`,
    ...(camp ? [`לינה: אוהל, מזרן ושק שינה${cold ? " חם, כי הלילות קרים" : ""}, ופנס ראש עם סוללה רזרבית.`] : []),
    `ביגוד: ${cold ? "חולצה מנדפת, פליז, מעיל גשם, כובע חם וכפפות" : hot ? "חולצה ארוכה ודקה, כובע רחב וקרם הגנה" : "שכבות, מעיל גשם דק וכובע"}. סט יבש לשינה בשקית אטומה, וזוג גרביים לכל יום או שניים.`,
    `אוכל: ${n === 1 ? "ארוחת צהריים וחטיפים" : `${n} ימים, ועוד ארוחה אחת רזרבה`}. דברים יבשים וקלים: שיבולת שועל, קוסקוס, עדשים, טחינה, אגוזים ותמרים.${camp ? " גזייה, סיר קטן ומצית." : ""}`,
    "בטיחות וניווט: ערכת עזרה ראשונה, פלסטרים לשלפוחיות, מפת סימון שבילים, מטען נייד ומשרוקית.",
    ...(camp ? ["אריזה: שק השינה למטה, אוכל ומים כבדים באמצע וקרוב לגב, בגדים מסביב. מעיל, פנס, חטיפים ועזרה ראשונה למעלה ובכיסים.", "משקל: עדיף שהתיק לא יעבור חמישית ממשקל הגוף."] : []),
  ];
}
export const packText = (p: Plan) => packList(p).join("\n");
