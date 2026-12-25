/**
 * What Naomi can follow by herself when the AI is off: answers to her own questions ("yes", "whatever"), changes to
 * what was asked ("further", "shorter", "not circular"), and questions about the routes on the screen.
 * Every fact comes from a route's record; anything else is said to be unknown.
 */
import { levelOf, trailGrade } from "../difficulty";
import { norm, search } from "../search";
import { trailMinutes } from "../trailFacts";
import type { Difficulty, Trail } from "../types";
import type { Card, Fact } from "./chat";
import type { Wishes } from "./wishes";

/** What a "yes" would mean right now. */
export type Offer = { drive: true } | { clear: (keyof Wishes)[] };

export const YES = /^\s*(כן|בטח|ברור|סבבה|יאללה|אוקיי?|אוקי|בסדר|קדימה|אפשר|למה לא|בכיף|מעולה|טוב|אשמח|ok|yes)(\s+(כן|בטח|תודה|בבקשה|אשמח|אפשר|קדימה))*\s*[.!]*\s*$/i;
export const NO = /^\s*(לא|ממש לא|לא תודה|עזבי|לא בא לי|לא רוצה|לא מתאים( לי)?)\s*[.!]*\s*$/;
/** "You choose": moves past the question that was asked. */
export const ANY = /לא משנה|לא אכפת|לא יודעת?|לא יודעים|לא בטוח|מה שבא|מה שתגידי|תבחרי|תחליטי|תפתיעי|הכל טוב|הכול טוב|זורמת?|גמיש/;
export const MORE = /^\s*(יש |אפשר |תני |תראי )?(לי )?(עוד|משהו אחר|אחרים|אחרות|הצעות אחרות|עוד הצעות|אופציות|אפשרויות)( (עוד|כמה|אפשרויות|אופציות|מסלולים|הצעות|אחד|אחרות|אחרים))*\s*[?.!]*\s*$|^\s*(משהו אחר|לא אהבתי|תראי עוד)/;

export const ELSEWHERE = /אזור(ים)? אחר(ים)?|מקום אחר|מקומות אחרים|איפשהו אחר/;
/** "I've already been there", "not the first one". */
export const BEEN = /(כבר )?(הייתי|היינו|עשיתי|עשינו|הלכתי|הלכנו) (שם|בו|בזה|בהם|אותו|אותם|את זה|בכולם|כבר|ב)|כבר (הייתי|היינו|עשיתי|עשינו|הלכתי|הלכנו)|לא (רוצה |אהבתי |בא לי )?(את )?ה(ראשון|שני|שלישי|אחרון)($|[\s,.!?])/;

/** "That's not what I asked for." */
export const WRONG = /לא (מה ש|זה מה ש)?(ביקשתי|ביקשנו|התכוונתי|התכוונו|אמרתי|אמרנו|רציתי)|לא הבנת|לא מבינה|לא הקשבת|טעית|זה לא נכון|לא קשור/;

const LEVELS: Difficulty[] = ["easy", "moderate", "difficult", "very-difficult"];
const wider = (n: number) => Math.min(300, Math.max(n + 30, Math.round((n * 1.5) / 10) * 10));

/** Changes to the wishes already known. `min` and `drives` are the walking and driving times of the routes on the screen. */
export function change(text: string, w: Wishes, min: number[], drives: number[]): { patch: Partial<Wishes>; clear: (keyof Wishes)[]; bare: boolean } {
  const patch: Partial<Wishes> = {};
  const clear: (keyof Wishes)[] = [];
  const s = ` ${text.replace(/[,.!?]/g, " ").replace(/\s+/g, " ").trim()} `;
  if (/רחוק יותר|יותר רחוק|להתרחק|רחוקים יותר|לנסוע יותר/.test(s)) patch.driveMin = w.driveMin ? wider(w.driveMin) : w.place ? 90 : undefined;
  else if (/קרוב יותר|יותר קרוב|פחות נסיעה|רחוק מדי|קרובים יותר/.test(s)) {
    patch.driveMin = Math.max(20, Math.round(((w.driveMin || (drives.length ? Math.min(...drives) : 90)) * 0.6) / 10) * 10);
    clear.push("near");
  }
  if (/קצר יותר|יותר קצר|קצרים יותר|ארוך מדי|ארוכים מדי|פחות הליכה/.test(s)) {
    const now = min.length ? Math.min(...min) : (w.maxMin ?? 180);
    patch.maxMin = Math.max(45, Math.floor((now * 0.9) / 15) * 15);
  } else if (/ארוך יותר|יותר ארוך|ארוכים יותר|קצר מדי|קצרים מדי/.test(s)) patch.minMin = Math.ceil(((min.length ? Math.max(...min) : (w.maxMin ?? 90)) * 1.15) / 15) * 15;
  const at = LEVELS.indexOf(w.level ?? "moderate");
  if (/קל יותר|יותר קל|קלים יותר|קשה מדי|קשים מדי/.test(s)) patch.level = LEVELS[Math.max(0, at - 1)];
  else if (/קשה יותר|יותר קשה|מאתגר יותר|יותר מאתגר|קל מדי|קלים מדי/.test(s)) patch.level = LEVELS[Math.min(3, at + 1)];

  if (/(בלי|ללא|לא עם|אין) (ה)?ילדים/.test(s)) clear.push("kids");
  if (/(בלי|ללא|לא עם|אין) (ה)?כלב/.test(s)) clear.push("dogs");
  if (/(לא|בלי) (חייב |חייבים |צריך |צריכים )?(להיות )?מעגלי|קווי/.test(s)) clear.push("loop");
  if (/בכל הארץ|בכל מקום/.test(s)) clear.push("avoid", "away");
  if (ELSEWHERE.test(s) || /בכל הארץ|בכל מקום/.test(s)) clear.push("regions", "near");
  if (/בכל הארץ|בכל מקום/.test(s)) patch.driveMin = 0;
  if (/יום אחר|תאריך אחר/.test(s)) clear.push("day");
  if (patch.driveMin === undefined) delete patch.driveMin;
  return { patch, clear, bare: !Object.keys(patch).length && !clear.length };
}

/** Which of the routes on the screen someone means. */
export function pointed(text: string, cards: Card[], byId: Map<string, Trail>): Card[] {
  const n = [/(^|\s)[בלעמ]{0,2}ה?ראשון($|[\s,.?!])/, /(^|\s)[בלעמ]{0,2}ה?שני($|[\s,.?!])/, /(^|\s)[בלעמ]{0,2}ה?שלישי($|[\s,.?!])/].findIndex((re) => re.test(text));
  if (n >= 0 && !/יום/.test(text)) return cards[n] ? [cards[n]] : [];
  if (/האחרון/.test(text)) return cards.slice(-1);
  const q = norm(text);
  const named = cards.filter((c) => q.includes(norm(byId.get(c.id)?.nameHe ?? "\0")));
  return named.length ? named : cards;
}

/** Which routes someone doesn't want again: by order, by any two words of the name ("Ramat Hanadiv"), or all of them. */
export function turnedDown(text: string, cards: Card[], byId: Map<string, Trail>): Card[] {
  const said = ` ${norm(text)} `;
  const named = cards.filter((c) => {
    const n = norm(byId.get(c.id)?.nameHe ?? "").split(" ").filter(Boolean);
    return n.some((x, i) => n[i + 1] && x.length > 1 && new RegExp(` [בלמ]?${x} ${n[i + 1]} `).test(said));
  });
  if (named.length) return named;
  // "I've been to Caesarea": a place that is not on the screen turns nothing down.
  return /(שם|בכולם|בהם|אותם|בו|אותו|בזה|את זה|ראשון|שני|שלישי|אחרון)([\s,.!?]|$)/.test(text) ? pointed(text, cards, byId) : [];
}

const ASKED: [RegExp, string][] = [
  [/כלב/, "כלבים"],
  [/מים|מעיין|מפל|לטבול|בריכ/, "מים בדרך"],
  [/צל|מוצל|יער/, "יער"],
  [/נסיעה|לנסוע/, "נסיעה"],
  [/כמה זמן|כמה שעות|לוקח/, "זמן הליכה"],
  [/כמה (קילומטר|ק["״]מ|קמ)|מה האורך|מה המרחק|אורך/, "אורך"],
  [/עלי(י)?ה|טיפוס/, "עלייה"],
  [/קשה|קל|קושי|רמה/, "קושי"],
  [/מעגלי|קווי/, "צורה"],
  [/נוף|תצפית/, "תצפיות"],
  [/היסטורי|עתיקות|אתרים/, "אתרים"],
  [/מערה|מערות/, "מערות"],
  [/איפה מתחיל|מאיפה מתחיל|נקודת התחלה|איך מגיעים/, "התחלה"],
  [/עונה|מתי כדאי/, "עונה מומלצת"],
  [/רחוק/, "נסיעה"],
  [/מסוכן|בטוח|בטיחות|להיזהר|סכנה/, "שימו לב"],
];
const QUESTION = /\?|^\s*(יש|האם|כמה|מה|מתי|מותר|אפשר עם|איפה|איזה|איזו|הוא|זה)\s/;

/** An answer about the routes on the screen, from their records. */
export function aboutShown(text: string, cards: Card[], facts: Fact[], byId: Map<string, Trail>): { say: string; cards?: Card[] } | null {
  if (!cards.length) return null;
  const all = cards.flatMap((c) => (byId.has(c.id) ? [{ c, t: byId.get(c.id)! }] : []));

  const most = text.match(/(הכי|הקצר ביותר|הארוך ביותר|הקל ביותר|הקרוב ביותר|הקשה ביותר)/);
  if (most && /איזה|איזו|מי|מה|מהם|ביניהם|מתוכם|\?/.test(text) && !/משהו|תני|תמצאי/.test(text)) {
    const effort = (t: Trail) => {
      const g = trailGrade(t);
      return g && levelOf(g.to) * 1e4 + (trailMinutes(t) ?? 0);
    };
    const by: [RegExp, (x: (typeof all)[0]) => number | null | undefined, number, string][] = [
      [/קצר/, (x) => trailMinutes(x.t), 1, "הקצר ביותר"],
      [/ארוך/, (x) => trailMinutes(x.t), -1, "הארוך ביותר"],
      [/קל/, (x) => effort(x.t), 1, "הקל ביותר"],
      [/קשה|מאתגר/, (x) => effort(x.t), -1, "הקשה ביותר"],
      [/קרוב/, (x) => x.c.driveMin, 1, "הקרוב ביותר"],
    ];
    const r = by.find(([re]) => re.test(text));
    if (r) {
      const have = all.flatMap((x) => (r[1](x) != null ? [{ ...x, v: r[1](x)! }] : [])).sort((a, b) => (a.v - b.v) * r[2]);
      if (have.length === all.length && have.length) return { say: `${r[3]} מביניהם: ${have[0].t.nameHe}.`, cards: [have[0].c] };
    }
  }

  if (/מה עדיף|איזה עדיף|מה (את )?ממליצה|על מה (את )?ממליצה|מה הכי שווה|איזה הכי (טוב|יפה|שווה)|מה היית/.test(text)) {
    const [x] = all;
    return x ? { say: `הייתי מתחילה עם ${x.t.nameHe}.${x.c.why.length ? ` ${x.c.why.join(". ")}.` : ""}`, cards: [x.c] } : null;
  }

  if (!QUESTION.test(text) || /משהו|מסלול עם|מסלולים עם|טיול/.test(text)) return null;
  const what = ASKED.find(([re]) => re.test(text));
  if (!what) return null;
  const lines = pointed(text, cards, byId).map((c) => {
    const f = facts.find((x) => x["שם"] === byId.get(c.id)?.nameHe);
    const v = f?.[what[1]];
    return `${byId.get(c.id)?.nameHe}: ${v ? (Array.isArray(v) ? v.join(", ") : String(v)) : what[1] === "שימו לב" ? "לא רשומה אצלי אזהרה, וזה לא אומר שהוא בטוח. בודקים מזג אוויר ואזהרות לפני היציאה" : "אין לי מידע על זה"}`;
  });
  return lines.length ? { say: `${lines.join(".\n")}.` } : null;
}

/** A route named in so many words: "tell me about…", or just its name. */
export function namedTrail(text: string, trails: Trail[], alone: boolean): string | null {
  const m = text.match(/(?:ספרי|תספרי|ספר)(?: לי)?(?: קצת)? על (?:מסלול |המסלול )?(.+?)[?.!]*$|(?:מה (?:את יודעת|יש לך)|מידע|פרטים) על (?:מסלול |המסלול )?(.+?)[?.!]*$/);
  const name = m?.[1] ?? m?.[2] ?? text.match(/^\s*(?:נלך על |ניקח את |אני רוצה את )?(ה(?:ראשון|שני|שלישי|אחרון))(?: (?:נשמע|נראה) .*)?[?.!]*\s*$/)?.[1];
  if (name) return name;
  if (!alone) return null;
  const q = norm(text);
  return q.length > 3 && search(trails, text).some((t) => norm(t.nameHe) === q || (q.split(" ").length > 1 && norm(t.nameHe).includes(q))) ? text.trim() : null;
}

export const SKY = /מזג ה?אוויר|מזג ה?אויר|תחזית|יהיה (חם|קר|גשם)|י?ירד גשם|צפוי גשם|כמה מעלות/;
/** Asks for a route without saying anything new about it. */
export const ANYTHING = /משהו|תמצאי|תמליצי|המלצה|המלצות|מסלול|טיול|לאן|תפתיעי/;

/** Things people say that need no search. */
export function smallTalk(text: string): string | null {
  const s = ` ${text.replace(/[,.!?]/g, " ").replace(/\s+/g, " ").trim()} `;
  if (/מה (כדאי |צריך |צריכים |חייב |חייבים )?(לקחת|להביא|לארוז|לוקחים)|איזה ציוד|מה לשים בתיק|כמה מים/.test(s))
    return "לפחות 3 ליטר מים לכל אחד, ובדרום או ביום חם 5 ליטר. כובע, נעליים סגורות, אוכל, פנס וטלפון טעון. כדאי לספר למישהו לאן יוצאים ומתי חוזרים.";
  if (/ (ב|ל|עם |ל)?(ה)?(עגלה|עגלות|עגלת תינוק|כיסא גלגלים) /.test(s)) return "אין לי מידע על מסלולים שמתאימים לעגלה, ואני לא רוצה לנחש. אפשר לבקש מסלול קל וקצר עם ילדים.";
  if (/כמה עולה|עולה כסף|מחיר|כניסה בתשלום|בתשלום|שעות פתיחה|פתוח בשבת|עד מתי פתוח/.test(s)) return "אין לי מידע על מחירים ועל שעות פתיחה. בשמורות ובגנים לאומיים בודקים באתר של רשות הטבע והגנים.";
  if (/שיטפון|שיטפונות|שטפון|שטפונות/.test(s)) return "לא נכנסים לנחל כשיש אזהרת שיטפונות או כשיורד גשם, גם אם הוא יורד רחוק. לפני כל יציאה בודקים את האזהרות של השירות המטאורולוגי.";
  if (/ (תודה|תודה רבה|אלופה|מהממת|אהבתי|מושלם|ביי|להתראות) /.test(s)) return "בכיף. טיול נעים, ואני כאן אם צריך עוד משהו.";
  if (/ (מי את|מה את|מה אתה|את בוט|את אמיתית|מה את יודעת|במה את|איך את עובדת|מה אפשר לשאול) /.test(s)) return "אני נעמי, המדריכה הדיגיטלית של האתר. ספרו לי מאיפה יוצאים, לכמה זמן ומה בא לכם לראות, ואמצא לכם מסלול. אפשר גם לשאול אותי על כל מסלול באתר.";
  if (/^ (היי|הי|שלום|אהלן|הלו|בוקר טוב|ערב טוב|צהריים טובים|מה נשמע|מה קורה|מה שלומך)( |$)/.test(s) && s.trim().split(" ").length < 6) return "היי! מאיפה יוצאים, ומה בא לכם לעשות?";
  return null;
}
