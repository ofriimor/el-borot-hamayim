/**
 * Searching by name the way people type: a missing letter, a swapped one, ק for כ, a partial word or the wrong keyboard
 * still find the walk. Exact matches come first, and guesses are shown only when nothing matches as typed.
 */
import { REGION_NAMES } from "./regions";
import type { Trail } from "./types";

const FINAL: Record<string, string> = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };
export const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\u0591-\u05c7]/g, (c) => (c === "\u05be" ? " " : ""))
    .replace(/["״׳'’`]/g, "")
    .replace(/[-–—.,:;()/·]/g, " ")
    .replace(/[ךםןףץ]/g, (c) => FINAL[c])
    .replace(/\s+/g, " ")
    .trim();

const SOUND: Record<string, string> = { ק: "כ", ח: "כ", ט: "ת", ש: "ס" };
/** How a word sounds: letters that sound alike are one, and the ones people drop are gone. */
export function sound(w: string) {
  const s = w.replace(/[קחטש]/g, (c) => SOUND[c]);
  return s.slice(0, 1).replace(/[עה]/, "א") + s.slice(1).replace(/[אהעוי]/g, "").replace(/(.)\1+/g, "$1");
}

/** Edits between two words (a swap of neighbours is one), giving up above `max`. With `prefix`, what follows in `b` is free. */
export function edits(a: string, b: string, max: number, prefix = false) {
  if (a.length - b.length > max || (!prefix && b.length - a.length > max)) return max + 1;
  let two: number[] = [];
  let one = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(one[j] + 1, row[j - 1] + 1, one[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], two[j - 2] + 1);
    }
    if (Math.min(...row) > max) return max + 1;
    two = one;
    one = row;
  }
  return prefix ? Math.min(...one) : one[b.length];
}

/** Words that open half the names. They help the order, and never decide alone. */
const COMMON = new Set(["נחל", "הר", "עינ", "עינות", "תל", "שביל", "מסלול", "מסלולי", "דרכ", "יער", "מעגלי", "סובב", "שמורת", "גנ", "לאומי", "ואדי", "חורבת", "של", "את", "אל", "ליד", "טיול", "ה", "ב", "ל", "עמ", "או"]);

interface Word {
  w: string;
  s: string;
  /** How much a match here says: the name itself, another name, a stop on the way. */
  k: number;
}
interface Entry {
  words: Word[];
  name: string;
  joined: string;
}
const cache = new WeakMap<Trail, Entry>();

function entry(t: Trail): Entry {
  let e = cache.get(t);
  if (e) return e;
  const best = new Map<string, number>();
  const put = (s: string | null | undefined, k: number) => {
    for (const w of norm(s ?? "").split(" ")) if (w && k > (best.get(w) ?? 0)) best.set(w, k);
  };
  put(t.nameHe, 1);
  put(t.nameEn, 0.9);
  t.alt?.forEach((a) => put(a, 0.85));
  t.segments.forEach((s) => put(s.nameHe, 0.45));
  put(t.official.start, 0.35);
  if (t.region) put(REGION_NAMES[t.region], 0.3);
  const names = [t.nameHe, t.nameEn ?? "", ...(t.alt ?? [])].map(norm);
  e = { words: [...best].map(([w, k]) => ({ w, s: sound(w), k })), name: names[0], joined: names.map((n) => n.replace(/ /g, "")).join("|") };
  cache.set(t, e);
  return e;
}

/** 1 the word itself · 0.9 its beginning · 0.8 with ה, ב, ל… before it · 0.7 inside a word · 0.6 sounds the same · up to 0.5 a typo · 0 no. */
function match(q: string, s: string, { w, s: ws }: Word, guess: boolean) {
  if (q === w) return 1;
  if (q.length > 1 && w.startsWith(q)) return 0.9;
  if ((w.length > 2 && /^[הבלמוכש]/.test(w) && w.slice(1) === q) || (q.length > 2 && /^[הבלמוכש]/.test(q) && q.slice(1) === w)) return 0.8;
  if (q.length > 2 && w.includes(q)) return 0.7;
  if (!guess) return 0;
  if (s.length > 1 && s === ws) return 0.6;
  if (s.length > 2 && ws.startsWith(s)) return 0.4;
  if (/\d/.test(q)) return 0;
  const max = q.length < 3 ? 0 : q.length < 7 ? 1 : 2;
  if (!max) return 0;
  const d = edits(q, w, max);
  if (d <= max) return q.length === 3 && w.length < 3 ? 0 : 0.5 - 0.1 * (d - 1);
  if (q.length > 3 && edits(q, w, max, true) <= max) return 0.3;
  if (s.length > 3 && edits(s, ws, 1) <= 1) return 0.3;
  return 0;
}

/** "bjk" typed with the keyboard still on English is נחל. */
const KEY: Record<string, string> = {};
[..."tcdsvuzjyhfknbxgpmera"].forEach((k, i) => (KEY[k] = [..."אבגדהוזחטיכלמנסעפצקרש"][i]));
Object.assign(KEY, { ",": "ת", i: "ן", o: "ם", ";": "ף", l: "ך", ".": "ץ" });
export const otherKeyboard = (q: string) => [...q.toLowerCase()].map((c) => KEY[c] ?? c).join("");

function scores(trails: Trail[], raw: string, guess: boolean) {
  const q = norm(raw);
  const words = q.split(" ").map((w) => ({ w, s: sound(w) }));
  const telling = words.filter((x) => !COMMON.has(x.w));
  const must = new Set((telling.length ? telling : words).map((x) => x.w));
  const together = q.replace(/ /g, "");
  const out = new Map<Trail, number>();
  for (const t of trails) {
    const e = entry(t);
    let sum = 0;
    let ok = true;
    for (const { w, s } of words) {
      let top = 0;
      for (const x of e.words) top = Math.max(top, match(w, s, x, guess) * (0.4 + 0.6 * x.k));
      if (!top && must.has(w)) {
        ok = false;
        break;
      }
      sum += must.has(w) ? top * 3 : top;
    }
    // Written as one word, or cut in another place.
    const whole = together.length > 3 && e.joined.includes(together);
    if (!ok && !whole) continue;
    if (whole) sum = Math.max(sum, words.length * 2) + 1;
    if (e.name === q) sum += 3;
    else if (e.name.startsWith(q)) sum += 1.5;
    out.set(t, sum - e.name.length / 200);
  }
  return out;
}

/** The trails that answer the search, best first. */
export function search(trails: Trail[], query: string): Trail[] {
  if (!norm(query)) return trails;
  for (const q of [query, ...(/[a-z]/i.test(query) ? [otherKeyboard(query)] : [])])
    for (const guess of [false, true]) {
      const found = scores(trails, q, guess);
      if (!found.size) continue;
      const list = [...found].sort((a, b) => b[1] - a[1]);
      // Among guesses, only those about as close as the best one.
      return list.filter((x) => !guess || x[1] > list[0][1] * 0.65).map(([t]) => t);
    }
  return [];
}
