/**
 * What someone does not want: "not near Jerusalem", "without the desert", "anywhere but the Golan", "not on Saturday".
 * Read before anything else and taken out of the sentence, so that a place that was refused is never taken for a wish.
 */
import type { Region } from "../types";
import { findPlace, TOWNS, type PlaceRow } from "./places";
import { DAYS, LIKES, REGION_WORDS } from "./understand";
import type { Like, Place } from "./wishes";

export interface Refused {
  regions: Region[];
  places: Place[];
  likes: Like[];
  /** Days of the week, or "today" and "tomorrow" as days from now. */
  days: { wd?: number; in?: number }[];
  /** "I'm not from Haifa": a correction, not a place to avoid. */
  notFrom: Place[];
  any: boolean;
  /** The sentence without the refusals. */
  rest: string;
}

/** Marks people add for emphasis, and the common spelling of "area". */
export const tidy = (s: string) => s.replace(/[*_~]/g, "").replace(/איזור/g, "אזור").replace(/\s+/g, " ").trim();

const NOT = /^[וש]?(לא|בלי|ללא|חוץ|למעט|מלבד|אל|נמאס)$/;
/** "Not more than", "not far from", "doesn't matter": these refuse nothing. */
const HARMLESS = /^(משנה|אכפת|יותר|רחוק|רחוקה|רחוקים|חייב|חייבת|חייבים|נעול|נעולה|נעולים|יודע|יודעת|יודעים|בטוח|בטוחה|פחות|מעבר)$/;
const FILLER = /^(כבר|רוצה|רוצים|רוצות|בא|לי|לנו|מתאים|מתאימה|מתאימים|אוהב|אוהבת|אוהבים|אהבתי|מעוניין|מעוניינת|מעוניינים|להיות|ללכת|לנסוע|לטייל|להגיע|לצאת|מסלול|מסלולים|טיול|טיולים|משהו|את|עם|שום|יותר|שוב|ליד|ב?ה?אזור|מה?אזור|לאזור|ב?אזורי|בסביבת|בסביבה|סביב|של|קרוב|קרובה|קרובים|שיהיה|יהיה|ב?כיוון|לכיוון|צריך|צריכה|צריכים|גם|דווקא|תציעי|תראי|תמליצי|תביאי|תחפשי|יוצא|יוצאת|יוצאים|גר|גרה|גרים)$/;
const NEAR = /^(ליד|ב?ה?אזור|מה?אזור|לאזור|בסביבת|סביב)$/;
const DESERT: Region[] = ["negev", "arava", "deadsea"];

export function refused(text: string, rows: PlaceRow[]): Refused {
  const out: Refused = { regions: [], places: [], likes: [], days: [], notFrom: [], any: false, rest: text };
  const words = tidy(text).replace(/([,.!?;:]+)(?=\s|$)/g, " $1 ").split(/\s+/).filter(Boolean);
  const keep = words.map(() => true);

  /** One refused thing starting at `i`; returns how many words it took. */
  const item = (i: number, near: boolean, except: boolean): number => {
    for (let n = 3; n > 0; n--) {
      const s = words.slice(i, i + n).join(" ");
      if (i + n > words.length || /[,!?;]/.test(s)) continue;
      const region = REGION_WORDS.find(([w]) => new RegExp(`^[ובלהמשכ]{0,3}(?:${w})$`).test(s))?.[1] ?? (/^[ובלהמ]{0,3}מדבר$/.test(s) ? DESERT : null);
      if (region) {
        out.regions.push(...region);
        return n;
      }
      for (const cut of [0, 1, 2]) {
        const prefix = s.slice(0, cut),
          name = s.slice(cut);
        if (!/^ו?[במל]?$/.test(prefix) || (n === 1 && !TOWNS.has(name) && !(near && name.length > 3))) continue;
        const p = findPlace(rows, name);
        if (!p) continue;
        if (prefix.endsWith("מ") && !except) out.notFrom.push(p);
        else {
          out.places.push(p);
          if (p.name === "ירושלים") out.regions.push("jerusalem");
        }
        return n;
      }
      const soon = s.match(/^ו?[בלה]?(היום|מחרתיים|מחר)$/)?.[1];
      const day = (n === 1 || (n === 2 && /^ו?[בל]?יום /.test(s))) && DAYS.find(([re]) => re.test(` ${s.replace(/^ו(?=[בלש])/, "")} `));
      if (soon || day) {
        out.days.push(soon ? { in: { היום: 0, מחר: 1, מחרתיים: 2 }[soon] } : { wd: (day as [RegExp, number])[1] });
        return n;
      }
      const like = LIKES.find(([re]) => re.test(` ${s.replace(/^ו/, "")} `));
      if (like && (n === 1 || (n === 2 && /^[ובלה]{0,2}(חוף|נחל) /.test(s)))) {
        out.likes.push(like[1]);
        return n;
      }
    }
    return 0;
  };

  for (let i = 0; i < words.length; i++) {
    const m = words[i].match(NOT);
    if (!m || words[i - 1] === "למה" || HARMLESS.test(words[i + 1] ?? "") || (m[1] === "אל" && !/^ת/.test(words[i + 1] ?? ""))) continue;
    let at = i + 1,
      end = 0,
      near = false;
    for (;;) {
      while (at < words.length && FILLER.test(words[at])) near = NEAR.test(words[at++]);
      const took = at < words.length ? item(at, near, m[1] !== "לא") : 0;
      if (!took) break;
      end = at += took;
      // "…or the Judean hills" is refused too; after a comma a new thought begins.
      if (/^(או|וגם|וגם לא)$/.test(words[at] ?? "")) at++;
      else if (!/^ו[א-ת]{2}/.test(words[at] ?? "") || NOT.test(words[at])) break;
    }
    if (end) {
      out.any = true;
      for (let k = i; k < end; k++) keep[k] = false;
      i = end - 1;
    }
  }
  out.regions = [...new Set(out.regions)];
  if (out.any) out.rest = words.filter((_, k) => keep[k]).join(" ").replace(/^[\s,.!?]+$/, "");
  return out;
}
