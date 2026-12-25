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
  /** Where they want to hike, when it isn't where they set out from. */
  near?: Place;
  /** How long they are ready to drive, in minutes; 0 means it doesn't matter. */
  driveMin?: number;
  regions?: Region[];
  /** Where they don't want to hike: this never gives way. */
  avoid?: Region[];
  away?: Place[];
  /** Routes on the screen they turned down, or have already walked. */
  skip?: string[];
  /** YYYY-MM-DD; "any" when they haven't decided. */
  day?: string;
  level?: Difficulty;
  /** The level is a direction, not a condition: one step harder may be offered too. */
  anyLevel?: boolean;
  /** Walking time, in minutes. */
  maxMin?: number;
  minMin?: number;
  likes?: Like[];
  loop?: boolean;
  kids?: boolean;
  dogs?: boolean;
  noHeights?: boolean;
}

export const AREAS: { l: string; r: Region[] }[] = [
  { l: "צפון", r: ["golan", "galilee", "valleys"] },
  { l: "מרכז", r: ["coast", "jerusalem", "shfela"] },
  { l: "דרום", r: ["negev", "arava", "deadsea"] },
];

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

export function nextAsk(w: Wishes, asked: Ask[]): Ask | null {
  const need: [Ask, boolean][] = [
    ["place", !w.place && !w.near && !w.regions?.length],
    ["drive", !!w.place && w.driveMin == null && !w.near && !w.regions?.length],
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

export const HERE = "כאן";
export const REGION_SHORT: Record<Region, string> = { golan: "הגולן והחרמון", galilee: "הגליל והכרמל", valleys: "העמקים", coast: "החוף והשרון", jerusalem: "ירושלים והרי יהודה", shfela: "השפלה", deadsea: "ים המלח", negev: "הנגב", arava: "הערבה ואילת", national: "כל הארץ" };
