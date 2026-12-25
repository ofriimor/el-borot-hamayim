/**
 * Reads a request in plain Hebrew without any service: used when the AI is off, unreachable or over its limit.
 * It fills in only what was clearly said; the rest is asked.
 */
import { findPlace, placeIn, townIn, type PlaceRow } from "./places";
import { addDays, nextDay, type Ask, type Like, type Wishes } from "./wishes";
import type { Region } from "../types";

const has = (s: string, re: RegExp) => re.test(s);
/** A Hebrew word with its usual one-letter prefixes. */
const word = (w: string) => new RegExp(`(?:^|[\\s,.!?])(?:[ובלהמשכ]{0,2})(?:${w})(?=$|[\\s,.!?])`);

export const REGION_WORDS: [string, Region[]][] = [
  ["צפון", ["golan", "galilee", "valleys"]],
  ["דרום", ["negev", "arava", "deadsea"]],
  ["מרכז", ["coast", "jerusalem", "shfela"]],
  ["גולן|חרמון", ["golan"]],
  ["גליל|כרמל", ["galilee"]],
  ["כינרת|כנרת|עמק יזרעאל|גלבוע|עמק המעיינות", ["valleys"]],
  ["שרון|מישור החוף", ["coast"]],
  ["הרי ירושלים|הרי יהודה", ["jerusalem"]],
  ["שפלה", ["shfela"]],
  ["ים המלח|מדבר יהודה", ["deadsea"]],
  ["נגב|מכתש רמון", ["negev"]],
  ["ערבה|הרי אילת", ["arava"]],
];
const REGIONS = REGION_WORDS.map(([w, r]): [RegExp, Region[]] => [word(w), r]);
export const LIKES: [RegExp, Like][] = [
  [/(^|\s)[בהולש]{0,2}(נוף|נופים|תצפית|תצפיות|יפה|רומנטי|מרשים)/, "view"],
  [/(^|\s)[בהולש]{0,2}(מים|מעיין|מעין|מעיינות|מפל|מפלים|בריכה|בריכות|להיכנס למים|לטבול|נחל זורם)/, "water"],
  [/(^|\s)[בהולש]{0,2}(יער|צל|מוצל|חורש|חורשה|עצים)/, "shade"],
  [/היסטורי|עתיקות|ארכיאולוג|חורבות|מבצר/, "history"],
  [/(^|\s)[בהולש]{0,2}(מדבר|מדברי|קניון)/, "desert"],
  [/(^|\s)[הולש]{0,2}(ים|חוף הים|חוף ים)($|[\s,.!?])(?!המלח)/, "sea"],
  [/מערה|מערות/, "cave"],
];
export const DAYS: [RegExp, number][] = [
  [/(^|\s)[בל]?(יום |ליום |ביום )?(ראשון|א׳|א')($|[\s,.!?])(?!לציון)/, 0],
  [/(^|\s)(ב?יום |ליום )(שני|ב׳|ב')($|[\s,.!?])/, 1],
  [/(^|\s)(ב?יום |ליום )(שלישי|ג׳|ג')($|[\s,.!?])/, 2],
  [/(^|\s)(ב?יום |ליום )(רביעי|ד׳|ד')($|[\s,.!?])/, 3],
  [/(^|\s)(ב?יום |ליום )(חמישי|ה׳|ה')($|[\s,.!?])/, 4],
  [/(^|\s)(ב|ל)?(יום |ליום |ביום )?(שישי|ו׳|ו')($|[\s,.!?])/, 5],
  [/(^|\s)[בלה]?(יום |ליום |ביום )?(שבת)($|[\s,.!?])/, 6],
];

const NUM: Record<string, number> = { שעה: 60, "שעה וחצי": 90, שעתיים: 120, "שעתיים וחצי": 150, "חצי שעה": 30, "רבע שעה": 15, "שלושת רבעי שעה": 45, "שלוש שעות": 180, "ארבע שעות": 240, "חמש שעות": 300, "שש שעות": 360 };
const SPAN = "(חצי שעה|רבע שעה|שלושת רבעי שעה|שעה וחצי|שעתיים וחצי|שעתיים|שלוש שעות|ארבע שעות|חמש שעות|שש שעות|שעה|\\d+(?:[.:]\\d+)? ?(?:דקות|דק׳|דק'|דק|שעות))";
function minutes(s: string): number {
  if (NUM[s]) return NUM[s];
  const n = s.match(/\d+(?:[.:]\d+)?/)![0];
  if (/דק/.test(s)) return Number(n);
  return n.includes(":") ? Number(n.split(":")[0]) * 60 + Number(n.split(":")[1]) : Number(n) * 60;
}

const MONTHS = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"];
/** "ב־10 בינואר" */
const MONTH = new RegExp(`(?:^|[^\\d])(\\d{1,2}) ?[בל]?(${MONTHS.join("|")})`);
export function understand(text: string, places: PlaceRow[], today: string, ask: Ask | null): Partial<Wishes> {
  const s = ` ${text.replace(/\s+/g, " ").trim()} `;
  const w: Partial<Wishes> = {};

  const named = REGIONS.some(([re]) => re.test(s));
  const from = placeIn(places, s);
  const town = townIn(places, text, from?.name);
  const place = from ?? town ?? (ask === "place" && !named ? findPlace(places, text.trim().replace(/^(אני |אנחנו )?(מ|ב)(?=\S{3})/, "").replace(/[.!?]$/, ""), true) ?? findPlace(places, text.trim(), true) : null);
  if (place) w.place = { name: place.name, lat: place.lat, lon: place.lon };
  // "Near Jerusalem" says how far as well.
  if (place && "near" in place) w.driveMin = 30;
  // "I'm in Tel Aviv, something in Eilat."
  if (place && town && town.name !== place.name) w.near = town;

  // Driving first: what is left of the times is walking.
  let rest = s;
  const drive = s.match(new RegExp(`${SPAN} ?(?:של |של ה)?(?:נסיעה|ברכב|באוטו|נהיגה)`)) ?? s.match(new RegExp(`(?:נסיעה|לנסוע|ברכב|באוטו)[^\\d,.]{0,14}?${SPAN}`)) ?? (ask === "drive" ? s.match(new RegExp(SPAN)) : null);
  if (drive) {
    w.driveMin = minutes(drive[1]);
    rest = s.replace(drive[0], " ");
  } else if (ask === "drive" && has(s, /לא משנה|לא אכפת|כמה שצריך/)) w.driveMin = 0;
  if (w.driveMin == null && has(s, /נסיעה (ממש |מאוד )?קצרה(?! יותר)/)) w.driveMin = 45;
  const walk = rest.match(new RegExp(`(עד |בערך |כ־|כ-|מקסימום |גג )?${SPAN}`));
  if (walk && (ask === "time" || has(rest, /הליכה|ללכת|מסלול|טיול|עד|גג|מקסימום|לכל היותר|פחות מ|לא יותר מ/) || rest.trim() === walk[0].trim())) w.maxMin = minutes(walk[2]);
  else if (has(rest, /חצי יום/)) Object.assign(w, { minMin: 120, maxMin: 240 });
  else if (has(rest, /יום שלם|כל היום/)) Object.assign(w, { minMin: 240, maxMin: 600 });
  else if (ask === "time" && has(s, /לא משנה|לא אכפת/)) w.maxMin = 0;
  // "טיול מעגלי קצר", "משהו נחמד וקצר", "לא ארוך"; a short drive is not a short walk.
  else if (has(rest, /(מסלול|טיול|הליכה|משהו)( [א-ת]+){0,3} ו?קצר(ה|ים)?(?=$|[\s,.!?])(?! (יותר|מדי))|קצרצר|לא (כזה |מאוד |ממש |יותר מדי )?ארוך|^\s*קצר(ה)?\s*$|(רציתי|רוצה|רוצים|רצינו|ביקשתי|ביקשנו|צריך להיות|שיהיה) (משהו )?קצר(?=$|[\s,.!?])(?! (יותר|מדי))/)) w.maxMin = 120;
  else if (has(rest, /(מסלול|טיול|משהו)( [א-ת]+){0,3} ו?ארוך(?=$|[\s,.!?])(?! (יותר|מדי))/)) w.minMin = 180;

  const regions = REGIONS.filter(([re]) => re.test(place ? s.replace(place.name, " ") : s)).flatMap(([, r]) => r);
  if (regions.length) w.regions = [...new Set(regions)];

  const date = s.match(/(?:^|\s)[בל]?[-־]?(\d{1,2})[./](\d{1,2})(?:[./]\d{2,4})?(?=$|[\s,.!?])/);
  if (date && +date[1] <= 31 && +date[2] >= 1 && +date[2] <= 12) {
    const of = (y: number) => `${y}-${date[2].padStart(2, "0")}-${date[1].padStart(2, "0")}`;
    const y = Number(today.slice(0, 4));
    const d = of(y) < today ? of(y + 1) : of(y);
    if (new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d) w.day = d;
  } else if (MONTH.test(s)) {
    const [, d, m] = s.match(MONTH)!;
    const of = (y: number) => `${y}-${String(MONTHS.indexOf(m) + 1).padStart(2, "0")}-${d.padStart(2, "0")}`;
    const y = Number(today.slice(0, 4));
    const day = of(y) < today ? of(y + 1) : of(y);
    if (!Number.isNaN(Date.parse(`${day}T12:00:00Z`)) && new Date(`${day}T12:00:00Z`).toISOString().slice(0, 10) === day) w.day = day;
  } else if (has(s, word("מחרתיים"))) w.day = addDays(today, 2);
  else if (has(s, word("מחר"))) w.day = addDays(today, 1);
  else if (has(s, /(^|\s)(היום|עכשיו)($|[\s,.!?])/) && !has(s, /כל היום/)) w.day = today;
  else {
    const d = DAYS.find(([re]) => re.test(s));
    if (d) w.day = addDays(nextDay(today, d[1]), has(s, /(שבוע הבא|הבאה? בשבוע הבא)/) && nextDay(today, d[1]) < addDays(today, 6 - new Date(`${today}T12:00:00Z`).getUTCDay() + 1) ? 7 : 0);
    else if (has(s, /סופ[״"]?ש|סוף ?ה?שבוע/)) w.day = nextDay(today, new Date(`${today}T12:00:00Z`).getUTCDay() === 6 ? 6 : 5);
    else if (ask === "day" && has(s, /לא (החלט|יודע|משנה)|גמיש|מתישהו/)) w.day = "any";
  }

  if (has(s, /(לא|בלי) (מיטיב|קשה|מאתגר|מאומץ)/)) w.level = has(s, /קל/) ? "easy" : "moderate";
  else if (has(s, /לא (קל|קלה|קליל)($|[\s,.!?])(?!מדי)/)) w.level = "moderate";
  else if (has(s, /מיטיבי? ?ת?י? לכת|מיטיבת לכת|מאוד קשה|קשה מאוד/)) w.level = "very-difficult";
  else if (has(s, /מאתגר|קשה|אתגר/)) w.level = "difficult";
  else if (has(s, /בינוני|רמה סבירה/)) w.level = "moderate";
  else if (has(s, /(^|\s)[בהומש]?(קל|קלה|קליל|קלילה|רגוע|רגועה|נינוח|למתחילים|למתחילה)($|[\s,.!?])/)) w.level = "easy";

  // "Moderate, but I'm not set on it."
  if ((w.level || ask === "level") && has(s, /גמיש|לא נעול|לא חייב|פחות או יותר|בערך|לא סגור|אפשר גם/)) w.anyLevel = true;

  const likes = LIKES.filter(([re]) => re.test(s)).map(([, l]) => l);
  if (likes.length) w.likes = likes;
  else if (ask === "likes" && has(s, /לא משנה|הפתיע|הכל|הכול/)) w.likes = [];

  if (has(s, /מעגלי/)) w.loop = true;
  if (has(s, /ילד|ילדים|ילדה|עגלה|משפחה|משפחתי/) && !has(s, /(בלי|ללא) (ה)?ילדים/)) w.kids = true;
  if (has(s, /(^|\s)[בהועל]{0,2}(כלב|כלבה|הכלב|הכלבה)($|[\s,.!?])/)) w.dogs = true;
  if (has(s, /פחד גבהים|פוחדת? מגבהים|מפחדת? מגבהים|בלי (סולמות|יתדות|גבהים)|חוששת? מגובה/)) w.noHeights = true;
  return w;
}
