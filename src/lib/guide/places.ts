import { edits, norm } from "../search";
import type { Place } from "./wishes";

/** [name, lat, lon] */
export type PlaceRow = [string, number, number];

/** Names people use that are not the official ones. */
const ALIAS: Record<string, string> = {
  "תל אביב": "תל אביב - יפו", "תא": "תל אביב - יפו", יפו: "תל אביב - יפו", "פתח תקוה": "פתח תקווה", "פת": "פתח תקווה", ראשון: "ראשון לציון", "ראשלצ": "ראשון לציון",
  "בש": "באר שבע", נתניה: "נתניה", מודיעין: "מודיעין-מכבים-רעות", "קריית שמונה": "קרית שמונה", "כפס": "כפר סבא", רמהש: "רמת השרון", זכרון: "זכרון יעקב", זיכרון: "זכרון יעקב", "זיכרון יעקב": "זכרון יעקב",
};
const spell = (s: string) => norm(s).replace(/קריית/g, "קרית").replace(/יי/g, "י").replace(/וו/g, "ו");
const index = new WeakMap<PlaceRow[], Map<string, PlaceRow>>();

function byName(rows: PlaceRow[]) {
  let m = index.get(rows);
  if (!m) {
    m = new Map(rows.map((r) => [spell(r[0]), r]));
    for (const [a, b] of Object.entries(ALIAS)) {
      const r = m.get(spell(b)) ?? rows.find((x) => spell(x[0]).startsWith(spell(b)));
      if (r) m.set(spell(a), r);
    }
    index.set(rows, m);
  }
  return m;
}
const place = (r: PlaceRow): Place => ({ name: r[0].replace(" - יפו", ""), lat: r[1], lon: r[2] });

/** The town someone named. `loose` forgives a typing mistake, for text that is known to be a name. */
export function findPlace(rows: PlaceRow[], name: string, loose = false): Place | null {
  const q = spell(name);
  if (q.length < 2) return null;
  const m = byName(rows);
  const hit = m.get(q);
  if (hit) return place(hit);
  if (!loose || q.length < 4) return null;
  const max = q.length > 7 ? 2 : 1;
  let best: { r: PlaceRow; d: number } | null = null;
  let tie = false;
  for (const [k, r] of m) {
    const d = edits(q, k, max);
    if (d > max) continue;
    if (!best || d < best.d) {
      best = { r, d };
      tie = false;
    } else if (d === best.d && r !== best.r) tie = true;
  }
  // Two towns equally close to what was typed: better to ask than to guess.
  return best && !tie ? place(best.r) : null;
}

/** Towns that are safe to read after a bare "ב": most small places share their name with a common word. */
export const TOWNS = new Set("אילת חיפה ירושלים ערד צפת טבריה נתניה עכו חדרה נצרת כרמיאל דימונה אשקלון אשדוד רמלה לוד מודיעין עפולה רחובות הרצליה רעננה נהריה שדרות ירוחם קצרין מטולה נתיבות אופקים".split(" "));

/** A town inside a sentence: "אני גרה בכפר יונה", "יוצאים מחיפה". Only after words that speak of where one is. */
const FROM = /(?:^|\s)(?:אני|אנחנו|גר|גרה|גרים|גרות|מתגורר|מתגוררת|מתגוררים|יוצא|יוצאת|יוצאים|יוצאות|לצאת|נצא|נוסע|נוסעת|נוסעים|נמצא|נמצאת|נמצאים|מגיע|מגיעה|מגיעים|ליד|מאזור|באזור|נסיעה|שעה|שעתיים|דקות)(?=\s)/g;
export function placeIn(rows: PlaceRow[], text: string): Place | (Place & { near: true }) | null {
  const words = text.replace(/[,.!?;:]/g, " , ").split(/\s+/).filter(Boolean);
  const line = words.join(" ");
  for (const m of line.matchAll(FROM)) {
    const after = line.slice(m.index + m[0].length).trim().split(" ");
    for (let skip = 0; skip < 2; skip++)
      for (let n = 4; n > 0; n--) {
        const part = after.slice(skip, skip + n);
        if (part.length < n || part.includes(",")) continue;
        const s = part.join(" ");
        const bare = /^[במל]/.test(s) && s.length > 3 ? findPlace(rows, s.slice(1)) : null;
        const near = /(ליד|אזור)$/.test(m[0]);
        const hit = bare ?? (near ? findPlace(rows, s) : null);
        if (hit) return near ? { ...hit, near } : hit;
      }
  }
  // "…מיטיבת לכת מחיפה": on its own, only a "from" and a full name.
  for (let i = 0; i < words.length; i++)
    for (let n = 4; n > 0; n--) {
      const s = words.slice(i, i + n).join(" ");
      if (s[0] !== "מ" || s.length < 5 || s.includes(",") || i + n > words.length) continue;
      const hit = findPlace(rows, s.slice(1));
      if (hit) return hit;
    }
  return null;
}

/** "משהו באילת", or just "אילת". */
export function townIn(rows: PlaceRow[], text: string, but?: string): (Place & { near?: true }) | null {
  const words = text.replace(/[,.!?;:]/g, " , ").split(/\s+/).filter(Boolean);
  for (let i = 0; i < words.length; i++)
    for (let n = 3; n > 0; n--) {
      const s = words.slice(i, i + n).join(" ");
      if (i + n > words.length || s.includes(",")) continue;
      const name = s[0] === "ב" && s !== "באר שבע" ? s.slice(1) : words.length === n ? s : "";
      if (!name || (n === 1 && !TOWNS.has(name))) continue;
      const hit = findPlace(rows, name);
      if (hit && hit.name !== but) return s === name ? hit : { ...hit, near: true };
    }
  return null;
}
