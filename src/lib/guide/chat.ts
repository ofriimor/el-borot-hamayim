/**
 * One turn of the chat with Naomi. She (Gemini) talks, understands and phrases; the app looks things up and chooses.
 * Everything here is plain logic with its surroundings passed in, so a whole conversation can be tested without a network.
 */
import { gradeText, trailGrade } from "../difficulty";
import { isLoop, trailKm } from "../filters";
import { formatKm } from "../geo";
import { search } from "../search";
import { gainFact, hoursText, trailMinutes } from "../trailFacts";
import type { Trail } from "../types";
import { GuideError, mergeWishes, type Reply } from "./ask";
import { driveMinutes, driveText, match, type Matches, type Pick, type Traits } from "./match";
import type { PlaceRow } from "./places";
import { daysIn, hardest, longIn, longNamed, packText, planBase, planEasier, planFacts, PLANNING, planText, planTrail, sleepText, type Nights, type Plan, type PlanAsk } from "./plan";
import { aboutShown, ANY, ANYTHING, BEEN, change, ELSEWHERE, MORE, namedTrail, NO, pointed, SKY, smallTalk, turnedDown, WRONG, YES, type Offer } from "./local";
import { refused, tidy } from "./not";
import { understand } from "./understand";
import { outlook, skyText, type Forecast, type Warnings } from "./weather";
import { addDays, dayText, HERE, minutesText, nextAsk, QUESTION, REGION_SHORT, weekday, type Ask, type Place, type Wishes } from "./wishes";

/** A route as it appears in the chat: only what its card needs, so the chat can be kept in the tab. */
export interface Card {
  id: string;
  drive: string | null;
  driveMin?: number | null;
  sky: string | null;
  why: string[];
  hot: boolean;
  note: string | null;
}
export interface Msg {
  me: boolean;
  text: string;
  cards?: Card[];
  plan?: Plan;
  /** Said by the app itself, under the message: warnings, and what could not be checked. */
  notes?: string[];
  more?: boolean;
}
export interface Chat {
  log: Msg[];
  w: Wishes;
  /** Suggestions not shown yet. */
  queue: Card[];
  asked: Ask[];
  /** What a "yes" to the last message means. */
  offer?: Offer;
  /** The trip of several days being planned. */
  plan?: Plan;
}
export const NEW_CHAT: Chat = { log: [], w: {}, queue: [], asked: [] };

/** What Naomi is told about a route: its record, in words. */
export type Fact = Record<string, string | string[] | boolean>;
export interface Said {
  turns: { me: boolean; text: string }[];
  audio?: string;
  known: object;
  shown: Fact[];
  forecast?: Record<string, string>;
  warnings?: string[];
  /** The plan on the screen. */
  plan?: object;
  found?: { routes: Fact[]; notes: string[]; plan?: object };
}
export interface World {
  trails: Trail[];
  traits: Traits;
  places: PlaceRow[];
  nights?: Nights;
  today: string;
  done: Set<string>;
  loved: Set<string>;
  sky: () => Promise<{ f: Forecast | null; w: Warnings | null }>;
  /** Null when the location isn't available. */
  locate: () => Promise<Place | null>;
  story: (id: string) => Promise<string | null>;
  ask: (s: Said) => Promise<Reply>;
}

const STEP = 3;
const TURNS = 14;
const names = (x: string[] | 1 | undefined) => (Array.isArray(x) ? x : []);

export function factOf(t: Trail, c: Card | null, traits: Traits, w: Wishes, done: Set<string>): Fact {
  const tr = traits[t.id.replace(/^osm-/, "")] ?? {};
  const km = trailKm(t),
    min = trailMinutes(t),
    up = gainFact(t),
    g = trailGrade(t),
    loop = isLoop(t);
  const out: Fact = { "שם": t.nameHe };
  const add = (k: string, v: string | string[] | null | undefined | false) => v && v.length && (out[k] = v);
  add("אזור", t.region && REGION_SHORT[t.region]);
  add("אורך", km != null && `${formatKm(km, 1)} ק״מ`);
  add("זמן הליכה", min != null && hoursText(min / 60));
  add("עלייה", up && `${Math.round(up.m)} מטר`);
  add("קושי", g && gradeText(g));
  add("צורה", loop == null ? null : loop ? "מעגלי" : "קווי, לא חוזר לנקודת ההתחלה");
  add("מים בדרך", names(tr.w));
  add("תצפיות", names(tr.v));
  add("אתרים", names(tr.h));
  add("מערות", names(tr.c));
  add("יער", tr.f != null && tr.f >= 0.4 && (tr.f >= 0.8 ? "כמעט כולו ביער" : "חלק גדול ממנו ביער"));
  add("התחלה", t.official.start);
  add("כלבים", t.dogs && "מותר עם כלב");
  add("עונה מומלצת", t.official.seasons);
  add("שימו לב", t.safety);
  add("מקטעים", t.segments.length > 1 && String(t.segments.length));
  if (done.has(`${t.id}-1`)) out["כבר הלכו בו"] = true;
  // From "here", a driving time would hint at where the person is: it stays on the card.
  if (c && w.place?.name !== HERE) add("נסיעה", c.drive);
  add("תחזית", c?.sky);
  return out;
}

const card = (p: Pick, w: Wishes): Card => ({ id: p.t.id, drive: driveText(p, w), driveMin: p.driveMin, sky: p.sky, why: p.why, hot: !!p.outlook?.hot, note: p.note });

/** What the app itself has to say about the results: what gave way, warnings, and what was not checked. */
export function notesFor(w: Wishes, m: Matches, s: { f: Forecast | null; w: Warnings | null }): string[] {
  const out: string[] = [];
  const day = w.day && w.day !== "any" ? w.day : null;
  if (m.picks.length && m.relaxed) out.push({ likes: "לא היה מסלול עם כל מה שרציתם לראות. אלה מתאימים בכל השאר.", time: "לא היה מסלול בדיוק באורך שביקשתם. אלה הקרובים אליו.", drive: "לא היה מסלול מתאים במרחק שביקשתם. אלה הקרובים ביותר.", both: "לא היה מסלול במרחק ובאורך שביקשתם. אלה הקרובים ביותר." }[m.relaxed]);
  if (m.heldBack) out.push(m.picks.length ? `${m.heldBack === 1 ? "מסלול אחד לא הוצע כי הוא מסוכן" : `${m.heldBack} מסלולים לא הוצעו כי הם מסוכנים`} במזג האוויר של אותו יום.` : "מה שמתאים מסוכן במזג האוויר של אותו יום. כדאי לבחור יום אחר.");
  if (day) {
    for (const x of new Set(m.picks.slice(0, STEP).flatMap((p) => p.outlook?.warnings ?? []).map((x) => x.text))) out.push(`אזהרה מהשירות המטאורולוגי: ${x}`);
    if (!s.f) out.push("לא הצלחנו לקבל תחזית. בדקו את מזג האוויר לפני היציאה, ואל תיכנסו לנחלים אם צפוי גשם.");
    else if (!s.f.days.includes(day)) out.push("התחזית ליום הזה עוד לא פורסמה. בדקו שוב כמה ימים לפני היציאה.");
    else if (!s.w) out.push("לא הצלחנו לבדוק אם יש אזהרות שיטפון. בדקו לפני היציאה.");
  }
  return out.filter(Boolean);
}

/** A number with a unit, or a named spring, stream or site, that appears in nothing Naomi was given. */
export function madeUp(say: string, given: string): boolean {
  const nums = new Set(given.match(/\d+(?:[.:]\d+)?/g) ?? []);
  for (const m of say.matchAll(/(\d+(?:[.:]\d+)?)\s*[־-]?\s*(ק["״]מ|קילומטר|מטר|מ['׳]|שעות|שעה|דק|מעלות|°)/g)) if (!nums.has(m[1])) return true;
  // Fine weather is a fact too: only a forecast can say it.
  if (/יום שמש|שמשי|מזג ה?אוויר (נעים|נהדר|מושלם|טוב|מצוין|יפה)/.test(say) && !given.includes("°")) return true;
  const flat = (s: string) => s.replace(/["״'׳־-]/g, " ").replace(/\s+/g, " ");
  const known = flat(given);
  const COMMON = /^(מים|זורם|זורמים|יבש|קטן|קטנה|גדול|גדולה|יפה|אחד|אחר|אחרת|או|עם|לא|בלי|טבע|לאומי|שמורת|הנחל|מדברי|שופע|קריר|נעים|של|ליד|באזור|קרוב|קצר|קל|לילה|הלילה|מוסדר|מסודר|מסומן|מסומנים|רשמי|פתוח|ציבורי|פרטי|מתאים|שנמצא|שמסומן|בסוף|בתוך|ביום|בקרבת|הזה|שלכם|ולא|ואז|כי|אם|יש|אין)$/;
  for (const m of flat(say).matchAll(/(?:^|\s)[ובלמהכש]{0,2}(נחל|עין|קניון|מפל|מפלי|חורבת|גן לאומי|שמורת|חניון לילה|חניון|אכסניית)\s+([א-ת]{2,})/g)) if (!COMMON.test(m[2]) && !known.includes(m[2])) return true;
  return false;
}
/** Pitching a tent just anywhere: firing zones, minefields and reserves make that bad advice. */
const wild = (s: string) => s.split(/[.\n!?]/).some((x) => /(להקים|תקימו|הקימו|לנטות|לישון|ללון|תישנו)( [א-ת]+)? ב?שטח/.test(x) && !/(^|[^א-ת])(לא|אסור|אין לכם|להימנע|בלי)([^א-ת]|$)/.test(x.split(/,? (?:ואפשר|אפשר|אבל|אז) /).at(-1)!));
/** What can be said of a reply: a long answer loses only the lines with invented facts, a short one is dropped whole. */
export function honest(say: string | undefined, given: string): string | null {
  if (!say) return null;
  const bad = (s: string) => madeUp(s, given) || wild(s);
  if (!bad(say)) return say;
  const lines = say.split("\n").filter((l) => l.trim());
  const kept = lines.filter((l) => !bad(l));
  return lines.length >= 4 && kept.length >= lines.length * 0.6 ? kept.join("\n") : null;
}
const EASIER = /קצר|קל יותר|יותר קל|פחות (שעות|הליכה)|ארוך מדי|ארוכים מדי|קשה (לי|לנו|מדי)|להקל/;
const SLEEP_Q = /איפה (ישנים|לישון|נישן|ללון)/;
const SEE_PAGE = "על זה אני לא רוצה להתחייב. את הפרטים המדויקים רואים בעמוד של כל מסלול.";
const EMERGENCY = /(הלכנו|הלכתי|אנחנו|אני)\s+(לאיבוד|אבודים|אבוד|אבודה)|צריכ(ים|ה)? חילוץ|נפצע|הוכש|הכיש|התייבש|איבד(ה)? הכרה/;
const SOS = "במצב חירום מתקשרים למשטרה, 100, או למד״א, 101.";

/** What was understood, said back: "עד שעתיים הליכה, עד שעה נסיעה מאילת". */
function recap(w: Wishes): string {
  const from = w.place && (w.place.name === HERE ? "מכאן" : `מ${w.place.name}`);
  const parts = [
    w.kids ? "קל, עם ילדים" : w.level && gradeText({ from: w.level, to: w.level, estimate: false }) + (w.anyLevel ? " בערך" : ""),
    w.near ? `ליד ${w.near.name}` : w.regions?.length === 1 ? `ב${REGION_SHORT[w.regions[0]].replace(/^ה/, "")}` : null,
    w.avoid?.length && w.avoid.length < 4 ? `בלי ${w.avoid.map((r) => REGION_SHORT[r]).join(", ")}` : null,
    w.away?.length ? w.away.filter((p) => p.name !== "ירושלים").map((p) => `לא ליד ${p.name}`).join(", ") : null,
    w.maxMin ? `עד ${minutesText(w.maxMin)} הליכה` : w.minMin ? `לפחות ${minutesText(w.minMin)} הליכה` : null,
    from && w.driveMin ? `עד ${minutesText(w.driveMin)} נסיעה ${from}` : from && w.place!.name !== HERE ? `יוצאים ${from}` : null,
  ];
  return parts.filter(Boolean).join(", ");
}
function found(m: Matches, w: Wishes, offer?: Offer): string {
  if (m.picks.length) {
    if (m.relaxed) return "לא מצאתי בדיוק את זה, אבל יש משהו קרוב.";
    const r = recap(w);
    return `${m.picks.length === 1 ? "מצאתי מסלול אחד שמתאים לכם" : "מצאתי כמה מסלולים שמתאימים לכם"}${r ? `: ${r}` : ""}.`;
  }
  if (m.heldBack) return "ליום הזה לא מצאתי מסלול בטוח. רוצים לנסות יום אחר?";
  const k = offer && "clear" in offer ? offer.clear[0] : null;
  if (k === "loop") return "לא מצאתי מסלול מעגלי שמתאים. לחפש גם מסלולים קוויים?";
  if (k === "dogs") return "לא מצאתי מסלול שידוע שמותר בו להיכנס עם כלב. לחפש בלי הכלב?";
  if (k === "level") return "לא מצאתי מסלול ברמה הזאת. לחפש גם ברמות אחרות?";
  if (k === "regions" || k === "near") return "לא מצאתי באזור הזה מסלול שמתאים. לחפש גם באזורים אחרים?";
  return "לא מצאתי מסלול שמתאים לזה. אפשר לשנות את האזור, האורך או היום.";
}
/** The one thing to give up that would bring results, for a question that a "yes" can answer. */
function rescue(w: Wishes, m: Matches, world: Parameters<typeof match>[1]): Offer | undefined {
  if (m.picks.length) return;
  if (m.heldBack) return { clear: ["day"] };
  for (const k of ["loop", "regions", "near", "level", "dogs"] as const) {
    if (w[k] == null) continue;
    const less = { ...w };
    delete less[k];
    if (match(less, world).picks.length) return { clear: [k] };
  }
}

/** The local questions, used only when the AI can't be reached. */
const LOCAL: Ask[] = ["place", "drive", "day", "level"];
const HELP = "עוד לא הבנתי. אפשר לכתוב למשל: ״אנחנו מכפר יונה, עד שעה נסיעה, משהו עם נוף בשבת״.";
const LOST = ["את זה לא הבנתי. אפשר לבקש משהו קרוב יותר, קצר יותר או קל יותר, לשנות יום, או לשאול על אחד המסלולים.", "גם את זה לא הבנתי, סליחה. נסו במילים אחרות: לאן, מתי, או כמה זמן ללכת."];
/** She never says the same "I didn't get that" twice in a row. */
const lost = (chat: Chat) => {
  if (!chat.log.length) return HELP;
  const said = chat.log.findLast((m) => !m.me)?.text ?? "";
  return LOST.find((x) => !said.endsWith(x))!;
};

/** The person said something: returns the chat with the answer in it. `heard` is called as soon as a recording is understood. */
export async function turn(said: { text: string } | { audio: string }, chat: Chat, world: World, heard: (text: string) => void = () => {}): Promise<Chat> {
  const { trails, traits, places, today, done, loved } = world;
  const byId = new Map(trails.map((t) => [t.id, t]));
  const typed = "text" in said ? said.text : null;
  const nth = /(^|\s)[בלעמ]{0,2}ה(ראשון|שני|שלישי|אחרון)($|[\s,.?!])/.test(typed ?? "") && !/יום/.test(typed ?? "");
  const last = (nth && chat.log.findLast((m) => (m.cards?.length ?? 0) > 1)?.cards) || (chat.log.findLast((m) => m.cards?.length)?.cards ?? []);
  const facts = (cards: Card[], w: Wishes) => cards.flatMap((c) => (byId.has(c.id) ? [factOf(byId.get(c.id)!, c, traits, w, done)] : []));

  const turns = chat.log.slice(-TURNS).map(({ me, text }) => ({ me, text }));
  const context = (w: Wishes) => ({ ...(chat.plan ? { plan: planFacts(chat.plan, today) } : {}), known: { ...w, skip: undefined, near: w.near?.name, away: w.away?.map((p) => p.name), place: w.place ? (w.place.name === HERE ? "known" : w.place.name) : undefined }, shown: facts(last, w) });

  // The week's sky where they set out from, so she can talk about it.
  const weather: Pick_<Said, "forecast" | "warnings"> = {};
  if (chat.w.place && chat.w.place.name !== HERE) {
    const s = await world.sky();
    const p = chat.w.place;
    if (s.f) {
      const near = s.f.at.reduce((a, b) => (Math.hypot(a.p[0] - p.lon, a.p[1] - p.lat) <= Math.hypot(b.p[0] - p.lon, b.p[1] - p.lat) ? a : b));
      weather.forecast = Object.fromEntries(s.f.days.flatMap((d, i) => (d >= today && near.d[i] ? [[d, skyText(near.d[i]!)]] : [])));
    }
    if (s.w) weather.warnings = [...new Set(s.w.list.map((x) => x.text))].slice(0, 5);
  }

  let r: Reply | null = null;
  try {
    r = await world.ask({ turns: typed ? [...turns, { me: true, text: typed }] : turns, ...("audio" in said ? { audio: said.audio } : {}), ...context(chat.w), ...weather });
  } catch (e) {
    if (!typed) {
      const text = e instanceof GuideError && e.why === "rate" ? "יש עומס כרגע. נסו שוב עוד רגע, או כתבו לי." : "ההקלטה לא הגיעה אליי. נסו שוב, או כתבו לי.";
      return { ...chat, log: [...chat.log, { me: false, text }] };
    }
  }
  const words = typed ?? r?.heard ?? "";
  if (!typed && words) heard(words);
  const mine: Msg[] = words ? [{ me: true, text: words }] : [];
  const sos = EMERGENCY.test(words) ? [SOS] : [];
  const answer = (c: Partial<Chat>, m: Omit<Msg, "me">): Chat => ({ ...chat, offer: undefined, ...c, log: [...chat.log, ...mine, { me: false, ...m, ...(sos.length || m.notes?.length ? { notes: [...sos, ...(m.notes ?? [])] } : {}) }] });

  let { w } = chat;
  let asked = chat.asked;
  let act = r?.act ?? "talk";
  let about = r?.about;
  let further = false;
  /** What is asked of a plan of several days. */
  let days: PlanAsk = {};
  /** The last thing shown was a plan, so a change of day or pace is about it. */
  const planning = !!chat.log.findLast((m) => m.plan || m.cards?.length)?.plan;
  const ai = !!r;

  const no = refused(words, places);
  const plainWords = no.any ? no.rest : tidy(words);
  // Routes they turned down, or have already walked. "The first one" is then a route, not a Sunday.
  const been = last.length > 0 && BEEN.test(tidy(words)) ? turnedDown(tidy(words), last, byId) : [];
  const said1 = (ask: Ask | null) => {
    const u = understand(plainWords, places, today, ask);
    if (been.length && !/יום/.test(plainWords)) delete u.day;
    return u;
  };

  if (r) {
    if (been.length) r.patch.skip = [...new Set([...(w.skip ?? []), ...been.map((x) => x.id)])];
    if (no.regions.length) r.patch.avoid = [...new Set([...(r.patch.avoid ?? []), ...no.regions])];
    if (no.places.length) r.patch.away = [...(w.away ?? []).filter((p) => !no.places.some((q) => q.name === p.name)), ...no.places];
    // A change of wishes needs a new search: what waits for "more" was chosen before it, and talk alone shows nothing.
    const now = mergeWishes(w, r.patch, r.clear);
    const changed = (Object.keys({ ...now, ...w }) as (keyof Wishes)[]).some((k) => JSON.stringify(now[k]) !== JSON.stringify(w[k]));
    if (changed && planning && act === "talk" && r.patch.day && r.patch.day !== "any") act = "plan";
    else if (changed && !planning && last.length && (act === "more" || (act === "talk" && !/\?/.test(words)))) act = "find";
    if (changed) chat = { ...chat, queue: [] };
    const long = longIn(words, trails);
    if (act !== "plan" && act !== "talk" && long && (daysIn(words) || PLANNING.test(words))) act = "plan";
    if (act === "plan") {
      days = { ...r.plan };
      days.days ??= daysIn(words);
      r.patch.day ??= said1(null).day;
      if (!r.patch.day) delete r.patch.day;
      const t = (days.trail && longNamed(days.trail, trails)) || long;
      days.trail = t?.id;
      // A place that isn't a trail of several days is where they want to be.
      if (!t && r.plan?.trail && !r.patch.regions && !r.patch.near) {
        const u = understand(r.plan.trail, places, today, null);
        if (u.regions) r.patch.regions = u.regions;
        else if (u.place) r.patch.near = u.place;
      }
    }
    if (act === "find") {
      // What was plainly said counts even when she missed it.
      const u = said1(null);
      for (const k of ["day", "driveMin", "loop", "level", "anyLevel", "kids", "dogs", "noHeights"] as const) if (u[k] != null && r.patch[k] == null && !r.clear.includes(k)) Object.assign(r.patch, { [k]: u[k] });
      if (r.patch.maxMin == null && r.patch.minMin == null && !r.clear.includes("maxMin")) Object.assign(r.patch, u.maxMin != null && { maxMin: u.maxMin }, u.minMin != null && { minMin: u.minMin });
    }
    w = mergeWishes(w, r.patch, r.clear);
    if (r.here) {
      const here = await world.locate();
      if (!here) return answer({ w }, { text: "אין לי גישה למיקום שלכם. מאיזה יישוב יוצאים?" });
      w = mergeWishes(w, { place: here });
    } else if (r.unknownPlace) {
      delete w.place;
      return answer({ w }, { text: `לא מצאתי יישוב בשם ${r.unknownPlace}. איזה יישוב נמצא לידכם?` });
    }
  } else {
    // No AI: the app's own parser and questions keep the conversation going.
    const open = nextAsk(w, asked);
    const before = chat.log.findLast((m) => !m.me)?.text ?? "";
    /** The question she has just asked, if she asked one. */
    const waiting = open && before.endsWith(QUESTION[open]) ? open : null;
    const shown = last.flatMap((c) => trailMinutes(byId.get(c.id) ?? ({} as Trail)) ?? []);
    if (sos.length) return answer({}, { text: "קודם כול מתקשרים לעזרה. אם אתם לא בטוחים איפה אתם, אל תמשיכו ללכת." });
    // A trip of several days, or a question about the one on the screen.
    const p = chat.plan;
    const long = longIn(words, trails);
    const n = daysIn(words);
    const SLEEP = /איפה (ישנים|לישון|נישן|ללון|אפשר לישון)|לינה|ללון|חניון|לישון/,
      PACK = /לקחת|לארוז|אריזה|ציוד|תרמיל|בתיק|מוצ'?׳?ילה/;
    if (p && !long && SLEEP.test(words)) return answer({}, { text: sleepText(p) });
    if (p && !long && PACK.test(words)) return answer({}, { text: packText(p) });
    if (planning && p && !long) {
      const avg = p.days.reduce((a, d) => a + d.min, 0) / p.days.length / 60;
      if (n) days = { days: n };
      else if (EASIER.test(words)) days = { hours: Math.max(3, Math.round(avg) - 1) };
      else if (/ארוך יותר|ארוכים יותר|יותר ארוך|קצר מדי/.test(words)) days = { hours: Math.min(9, Math.round(avg) + 1) };
      else if (/הפוך|הכיוון השני|מהסוף להתחלה|מדרום לצפון/.test(words)) days = { back: !p.ask.back };
      const u = understand(plainWords, places, today, null);
      if (u.day) w = mergeWishes(w, { day: u.day });
      if (Object.keys(days).length || (u.day && Object.keys(u).length === 1)) act = "plan";
    }
    if (act !== "plan" && ((long && !/ספרי|ספר לי|מידע|פרטים|סיפור/.test(words)) || (n && n > 1 && /טיול|לטייל|מסלול|תכנ|טרק|חופש/.test(words)))) {
      act = "plan";
      days = { trail: long?.id, days: n };
      const u = understand(plainWords, places, today, null);
      if (long) w = mergeWishes(w, { ...(u.day ? { day: u.day } : {}), ...(u.regions ? { regions: u.regions } : {}) });
      else w = mergeWishes(w, u);
    }
    if (act === "plan") {
      /* below */
    } else if (!no.any && MORE.test(words) && last.length) {
      if (!chat.queue.length) return answer({}, { text: "אלה כל המסלולים שמתאימים לזה. אפשר להתרחק, או לשנות את האורך או היום." });
      act = "more";
    } else {
      const yes = !no.any && YES.test(words),
        nope = NO.test(words);
      if (nope && !waiting) return answer({}, { text: "אין בעיה. מה לשנות? המרחק, האורך, הרמה או היום?" });
      if (yes && !chat.offer && !waiting) {
        if (chat.queue.length) act = "more";
        else return answer({}, { text: last.length ? "על איזה מהם לספר לכם? אפשר גם לבקש משהו רחוק יותר, או יום אחר." : QUESTION[open ?? "place"] });
      } else if (yes && waiting) return answer({}, { text: QUESTION[waiting] });
      else {
        const c = yes && chat.offer ? { patch: {}, clear: "clear" in chat.offer ? chat.offer.clear : (["driveMin"] as (keyof Wishes)[]), bare: false } : change(plainWords, w, shown, last.flatMap((x) => x.driveMin ?? []));
        if (been.length || no.any) c.bare = false;
        if (c.bare && SKY.test(words) && !/מסלול|טיול/.test(words)) {
          const day = understand(words, places, today, null).day ?? (w.day && w.day !== "any" ? w.day : today);
          if (!w.place || w.place.name === HERE) return answer({}, { text: "כדי לבדוק תחזית אני צריכה לדעת ליד איזה יישוב." });
          const f = weather.forecast?.[day];
          return answer({}, {
            text: f ? `ליד ${w.place.name}, ${dayText(day, today)}: ${f}.` : weather.forecast ? "התחזית ליום הזה עוד לא פורסמה." : "לא הצלחתי לקבל תחזית כרגע. בדקו לפני היציאה.",
            notes: weather.warnings ? weather.warnings.map((x) => `אזהרה מהשירות המטאורולוגי: ${x}`) : ["לא הצלחנו לבדוק אם יש אזהרות שיטפון. בדקו לפני היציאה."],
          });
        }
        if (c.bare && !nope) {
          const facts1 = last.flatMap((x) => (byId.has(x.id) ? [{ ...factOf(byId.get(x.id)!, x, traits, w, done), ...(x.drive ? { "נסיעה": x.drive } : {}) }] : []));
          const a = aboutShown(words, last, facts1, byId);
          if (a) return answer({}, { text: a.say, ...(a.cards ? { cards: a.cards } : {}), more: false });
          // Wrong answer: she says what she understood, so that it can be put right.
          if (WRONG.test(words) && !Object.keys(understand(plainWords, places, today, null)).length) {
            const r = recap(w);
            return answer({}, { text: r ? `סליחה. זה מה שהבנתי: ${r}. מה לתקן?` : "סליחה. מאיפה יוצאים, ומה בא לכם לעשות?" });
          }
          const small = smallTalk(words);
          if (small) return answer({}, { text: small });
        }
        const here = /(מהמיקום|מאיפה שאני|מכאן|ממני)/.test(words) ? await world.locate() : null;
        if (/מהמיקום|מאיפה שאני/.test(words) && !here) return answer({}, { text: "אין לי גישה למיקום שלכם. מאיזה יישוב יוצאים?" });
        const patch: Partial<Wishes> = { ...said1(open), ...(here ? { place: here } : {}) };
        if (patch.place && patch.place.name === w.place?.name) {
          // The same town again, "still in Eilat", says nothing new about how far.
          delete patch.place;
          if (w.driveMin != null && !/נסיעה|לנסוע|ברכב|באוטו/.test(words)) delete patch.driveMin;
        }
        // A town to hike by, when it is already known where they set out from.
        const by = patch.place && patch.driveMin === 30 && w.place && !patch.near && !/נסיעה|לנסוע|ברכב|באוטו/.test(words) && !/(^|\s)(אני|אנחנו|גר|גרה|גרים|יוצא|יוצאת|יוצאים)\s/.test(words);
        if (by) {
          patch.near = patch.place!;
          delete patch.place;
        }
        // Somewhere named on purpose is worth the drive, however long.
        if (patch.near || (patch.regions && patch.driveMin == null)) patch.driveMin = 0;
        if (been.length) patch.skip = [...new Set([...(w.skip ?? []), ...been.map((x) => x.id)])];
        if (no.regions.length) patch.avoid = no.regions;
        if (no.places.length) patch.away = [...(w.away ?? []).filter((p) => !no.places.some((q) => q.name === p.name)), ...no.places];
        // Asked for by name after all.
        if (patch.near && w.away && !patch.away) patch.away = w.away.filter((p) => p.name !== patch.near!.name);
        if (patch.near?.name === "ירושלים" && w.avoid) patch.regions = ["jerusalem"];
        const dropped = [...no.places, ...no.notFrom].map((p) => p.name);
        if (w.near && dropped.includes(w.near.name)) c.clear.push("near");
        if (w.place && no.notFrom.some((p) => p.name === w.place!.name) && !patch.place) c.clear.push("place");
        if (no.likes.length && w.likes && !patch.likes) patch.likes = w.likes.filter((l) => !no.likes.includes(l));
        if (!patch.day && no.days.some((d) => !w.day || w.day === "any" || (d.in != null ? addDays(today, d.in) === w.day : weekday(w.day) === d.wd))) c.clear.push("day");
        // "Other areas", when none was named: not the ones on the screen.
        const other = ELSEWHERE.test(plainWords) && !patch.regions && !patch.near;
        if (other && !no.any && !w.regions && !w.near) patch.avoid = [...new Set(last.flatMap((x) => byId.get(x.id)?.region ?? []))];
        const elsewhere = patch.near ? (["regions"] as const) : patch.regions || patch.place ? (["near", ...(patch.regions ? [] : (["regions"] as const))] as const) : [];
        const named = c.bare && !waiting ? namedTrail(plainWords, trails, !Object.keys(patch).length) : null;
        if (named) {
          act = "about";
          about = /^ה?(ראשון|שני|שלישי|אחרון)$/.test(named) && last.length ? byId.get(pointed(named.replace(/^ה?/, "ה"), last, byId)[0]?.id)?.nameHe ?? named : named;
        } else {
          Object.assign(patch, c.patch);
          for (const k of c.clear) delete patch[k];
          const understood = Object.keys(patch).some((k) => !["avoid", "away", "skip"].includes(k));
          const anything = ANYTHING.test(words);
          const skip = anything || (!!waiting && (nope || ANY.test(words)));
          if (!Object.keys(patch).length && c.bare && !skip) return answer({}, { text: waiting ? `${lost(chat)} ${QUESTION[waiting]}` : lost(chat) });
          w = mergeWishes(w, patch, [...c.clear, ...elsewhere]);
          if (c.clear.includes("day") && !patch.day) return answer({ w, asked: asked.filter((x) => x !== "day") }, { text: QUESTION.day });
          if (c.clear.includes("regions") && !patch.avoid?.length && !patch.regions && !patch.near && patch.driveMin == null) return answer({ w, asked }, { text: "לאיזה אזור? למשל הגולן, ירושלים או הנגב." });
          if (open && chat.log.length && !(no.any && waiting && !understood)) asked = [...asked, open];
          const next = nextAsk(w, asked);
          if (next && LOCAL.includes(next)) return answer({ w, asked }, { text: QUESTION[next] });
          // Asking again for the same thing means "show me others".
          act = last.length && chat.queue.length && JSON.stringify(w) === JSON.stringify({ ...w, ...chat.w }) && Object.keys(w).length === Object.keys(chat.w).length ? "more" : "find";
          further = /רחוק יותר|יותר רחוק|להתרחק|רחוקים יותר/.test(words);
        }
      }
    }
  }

  if (act === "talk") {
    const given = JSON.stringify([turns, words, context(w), weather]);
    const text = honest(r?.say, given);
    // About a plan there is always something true to say.
    const p = chat.plan;
    const plain = p && /ישנ|לישון|לינה|ללון|חניון/.test(words) ? sleepText(p) : p && /לקחת|לארוז|אריזה|ציוד/.test(words) ? packText(p) : SEE_PAGE;
    return answer({ w }, { text: text ?? (r?.say ? plain : HELP) });
  }

  /** Lets Naomi phrase the answer over what was found; with no answer, or one with invented facts, the app says it plainly. */
  const phrase = async (cards: Card[], notes: string[], plain: string, extra: Fact = {}, plan?: object) => {
    if (!ai) return plain;
    const routes = facts(cards, w).map((f) => ({ ...f, ...extra }));
    try {
      const a = await world.ask({ turns: [...turns, { me: true, text: words }], ...context(w), ...weather, shown: [], found: { routes, notes, ...(plan ? { plan } : {}) }, ...(plan ? { plan: undefined } : {}) });
      return honest(a.say, JSON.stringify([turns, words, routes, notes, plan, context(w).known, weather])) ?? plain;
    } catch {
      return plain;
    }
  };

  if (act === "plan") {
    // A change keeps the rest of the plan; days and hours take each other's place.
    const old = chat.plan?.ask;
    const same = old && (!days.trail || days.trail === old.trail) && !(old.trail && !days.trail && (r?.patch.regions || r?.patch.near));
    const said = Object.fromEntries(Object.entries(days).filter(([, v]) => v != null)) as PlanAsk;
    const ask: PlanAsk = { ...(same ? old : {}), ...said };
    if (said.hours && !said.days) delete ask.days;
    if (said.days && !said.hours) delete ask.hours;
    const t = ask.trail ? byId.get(ask.trail) : undefined;
    if (!t && !w.regions?.length && !w.near && !w.place) return answer({ w }, { text: honest(r?.say, JSON.stringify([turns, words])) ?? "בשמחה. איפה בא לכם לטייל? אפשר שביל ארוך, למשל שביל הגולן או ים אל ים, או כמה ימים באזור אחד." });
    const s = w.day && w.day !== "any" ? await world.sky() : { f: null, w: null };
    const at = { trails, traits, places, nights: world.nights, forecast: s.f, warnings: s.w, today, done, loved };
    // "Shorter days" is for the app to work out, not for her to guess a number.
    const easier = t && same && chat.plan && !daysIn(words) && EASIER.test(words);
    const plan = easier ? planEasier(t, chat.plan!, w, at) : t ? planTrail(t, ask, w, at) : planBase(ask, w, at);
    if (!plan) return answer({ w }, { text: "לא מצאתי שם מסלולים שמתאימים לכמה ימים. אפשר לנסות אזור אחר, או רמה אחרת." });
    const plain = SLEEP_Q.test(words) ? sleepText(plan) : planText(plan);
    return answer({ w, plan, queue: [] }, { text: await phrase([], plan.notes, plain, {}, { ...planFacts(plan, today), ...(chat.plan && same ? { "לפני השינוי": `${chat.plan.days.length} ימים, היום הארוך היה ${hoursText(hardest(chat.plan).min / 60)}` } : {}) }), plan, notes: plan.notes });
  }

  if (act === "about" && about) {
    const t = search(trails, about)[0];
    if (!t) return answer({ w }, { text: await phrase([], [`אין באתר מסלול בשם ${about}`], `לא מצאתי באתר מסלול בשם ${about}. אפשר לכתוב את השם אחרת?`) });
    const s = await world.sky();
    const day = w.day && w.day !== "any" ? w.day : null;
    const o = day ? outlook(t, traits[t.id.replace(/^osm-/, "")], day, s.f, s.w) : null;
    const from = t.start ?? t.center;
    const p: Pick = { t, score: 0, driveMin: w.place && from ? driveMinutes(w.place, from) : null, minutes: trailMinutes(t) ?? 0, why: [], sky: o?.row ? skyText(o.row) : null, outlook: o, note: t.safety ?? null };
    const c = card(p, w);
    const notes = o?.stop ? ["לא כדאי לצאת למסלול הזה ביום שבחרתם: צפוי שם גשם, סערה או שיטפון."] : day && (!s.f || !s.w) ? ["לא הצלחנו לבדוק את מזג האוויר והאזהרות. בדקו לפני היציאה."] : [];
    const story = await world.story(t.id);
    return answer({ w }, { text: await phrase([c], notes, story ? `${t.nameHe}. ${story}` : `הנה מה שיש לי על ${t.nameHe}.`, story ? { "סיפור על המקום": story } : {}), cards: [c], notes });
  }

  if (act === "more" && chat.queue.length) {
    const cards = chat.queue.slice(0, STEP),
      queue = chat.queue.slice(STEP);
    return answer({ w, queue }, { text: await phrase(cards, [], "הנה עוד כמה."), cards, more: queue.length > 0 });
  }

  const s = await world.sky();
  const at = { trails, traits, forecast: s.f, warnings: s.w, today, done, loved };
  const m = match(w, at);
  const offer = rescue(w, m, at);
  const farthest = further ? Math.max(0, ...last.map((x) => x.driveMin ?? 0)) : 0;
  const all = m.picks.map((p) => card(p, w)).sort((a, b) => (further ? 1 : 0) * (Number((b.driveMin ?? 0) > farthest) - Number((a.driveMin ?? 0) > farthest)));
  const cards = all.slice(0, STEP),
    queue = all.slice(STEP);
  const notes = notesFor(w, m, s);
  return answer({ w, asked, queue, offer }, { text: await phrase(cards, notes, found(m, w, offer)), ...(cards.length ? { cards } : {}), notes, more: queue.length > 0 });
}
type Pick_<T, K extends keyof T> = { [P in K]?: T[P] };
