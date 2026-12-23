import type { Difficulty, Region } from "../types";

export type Like = "water" | "view" | "history" | "shade" | "desert" | "sea" | "cave";
export interface Place {
  name: string;
  lat: number;
  lon: number;
}

/** Everything the guide knows about the hike someone wants. Only what they said is filled in. */
export interface Wishes {
  place?: Place | null;
  /** How long they are ready to drive, in minutes; 0 means it doesn't matter. */
  driveMin?: number;
  regions?: Region[];
  /** YYYY-MM-DD; "any" when they haven't decided. */
  day?: string;
  level?: Difficulty;
  /** Walking time, in minutes. */
  maxMin?: number;
  minMin?: number;
  likes?: Like[];
  loop?: boolean;
  kids?: boolean;
  dogs?: boolean;
  noHeights?: boolean;
}

export const LIKE_LABEL: Record<Like, string> = { view: "נוף", water: "מים", shade: "יער וצל", history: "היסטוריה", desert: "מדבר", sea: "ים", cave: "מערות" };
export const AREAS: { l: string; r: Region[] }[] = [
  { l: "צפון", r: ["golan", "galilee", "valleys"] },
  { l: "מרכז", r: ["coast", "jerusalem", "shfela"] },
  { l: "דרום", r: ["negev", "arava", "deadsea"] },
];
export const LEVEL_WISH: Record<Difficulty, string> = { easy: "קל", moderate: "בינוני", difficult: "מאתגר", "very-difficult": "למיטיבי לכת" };

/* ---------- days, always by the clock in Israel ---------- */
export const todayIL = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(now);
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();
const NAMES = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
/** The coming Friday, Saturday… (today counts). */
export const nextDay = (today: string, wd: number) => addDays(today, (wd - weekday(today) + 7) % 7);
export function dayText(day: string, today: string) {
  const [, m, d] = day.split("-").map(Number);
  const n = day === today ? "היום" : day === addDays(today, 1) ? "מחר" : weekday(day) === 6 ? "שבת" : `יום ${NAMES[weekday(day)]}`;
  return `${n}, ${d}.${m}`;
}
export function minutesText(min: number) {
  if (min < 60) return `${min} דק׳`;
  const h = min / 60;
  if (h === 1) return "שעה";
  if (h === 2) return "שעתיים";
  return Number.isInteger(h) ? `${h} שעות` : `${Math.floor(h)}:${String(min % 60).padStart(2, "0")} שעות`;
}

/* ---------- the questions, one at a time, only about what is still missing ---------- */
export type Ask = "place" | "drive" | "day" | "level" | "time" | "likes";
export interface Choice {
  l: string;
  set?: Partial<Wishes>;
  /** Uses this device's location. */
  here?: true;
}

export function nextAsk(w: Wishes, asked: Ask[]): Ask | null {
  const need: [Ask, boolean][] = [
    ["place", !w.place && !w.regions?.length],
    ["drive", !!w.place && w.driveMin == null && !w.regions?.length],
    ["day", !w.day],
    ["level", !w.level && !w.kids],
    ["time", w.maxMin == null && w.minMin == null],
    ["likes", !w.likes],
  ];
  return need.find(([k, missing]) => missing && !asked.includes(k))?.[0] ?? null;
}

export const QUESTION: Record<Ask, string> = {
  place: "מאיפה יוצאים?",
  drive: "כמה זמן נסיעה מתאים לכם?",
  day: "לאיזה יום?",
  level: "איזו רמה מתאימה לכם?",
  time: "כמה זמן בא לכם ללכת?",
  likes: "מה הכי בא לכם לראות?",
};

export function choices(ask: Ask, today: string): Choice[] {
  switch (ask) {
    case "place":
      return [{ l: "מהמיקום שלי", here: true }, ...AREAS.map((a) => ({ l: a.l, set: { regions: a.r } }))];
    case "drive":
      return [30, 60, 90, 120].map((m): Choice => ({ l: m === 30 ? "עד חצי שעה" : m === 90 ? "עד שעה וחצי" : `עד ${minutesText(m)}`, set: { driveMin: m } })).concat({ l: "לא משנה", set: { driveMin: 0 } });
    case "day": {
      const days = [...new Set([today, addDays(today, 1), nextDay(today, 5), nextDay(today, 6)])].sort();
      return [...days.map((d) => ({ l: dayText(d, today), set: { day: d } })), { l: "עוד לא החלטנו", set: { day: "any" } }];
    }
    case "level":
      return (["easy", "moderate", "difficult", "very-difficult"] as const).map((v) => ({ l: LEVEL_WISH[v], set: { level: v } }));
    case "time":
      return [
        { l: "עד שעתיים", set: { maxMin: 120 } },
        { l: "חצי יום", set: { minMin: 120, maxMin: 240 } },
        { l: "יום שלם", set: { minMin: 240, maxMin: 600 } },
        { l: "לא משנה", set: { maxMin: 0 } },
      ];
    case "likes":
      return [...(["view", "water", "shade", "history", "desert"] as const).map((v) => ({ l: LIKE_LABEL[v], set: { likes: [v] } })), { l: "הפתיעו אותנו", set: { likes: [] } }];
  }
}

/** What was understood, each as a small label that can be taken back. */
export function summary(w: Wishes, today: string): { k: (keyof Wishes)[]; l: string }[] {
  const out: { k: (keyof Wishes)[]; l: string }[] = [];
  if (w.place) out.push({ k: ["place", "driveMin"], l: w.place.name === HERE ? "מהמיקום שלי" : `מ${w.place.name}` });
  if (w.driveMin) out.push({ k: ["driveMin"], l: `עד ${minutesText(w.driveMin)} נסיעה` });
  if (w.regions?.length) {
    const a = AREAS.find((x) => x.r.length === w.regions!.length && x.r.every((r) => w.regions!.includes(r)));
    out.push({ k: ["regions"], l: a ? a.l : w.regions.map((r) => REGION_SHORT[r]).join(", ") });
  }
  if (w.day && w.day !== "any") out.push({ k: ["day"], l: dayText(w.day, today) });
  if (w.level) out.push({ k: ["level"], l: LEVEL_WISH[w.level] });
  if (w.maxMin || w.minMin) out.push({ k: ["maxMin", "minMin"], l: w.maxMin && w.minMin ? `${minutesText(w.minMin)} עד ${minutesText(w.maxMin)} הליכה` : w.maxMin ? `עד ${minutesText(w.maxMin)} הליכה` : `מעל ${minutesText(w.minMin!)} הליכה` });
  if (w.likes?.length) out.push({ k: ["likes"], l: w.likes.map((x) => LIKE_LABEL[x]).join(", ") });
  if (w.loop != null) out.push({ k: ["loop"], l: w.loop ? "מעגלי" : "קווי" });
  if (w.kids) out.push({ k: ["kids"], l: "עם ילדים" });
  if (w.dogs) out.push({ k: ["dogs"], l: "עם כלב" });
  if (w.noHeights) out.push({ k: ["noHeights"], l: "בלי גבהים" });
  return out;
}
export const HERE = "כאן";
export const REGION_SHORT: Record<Region, string> = { golan: "הגולן והחרמון", galilee: "הגליל והכרמל", valleys: "העמקים", coast: "החוף והשרון", jerusalem: "ירושלים והרי יהודה", shfela: "השפלה", deadsea: "ים המלח", negev: "הנגב", arava: "הערבה ואילת", national: "כל הארץ" };
