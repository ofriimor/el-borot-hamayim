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
import { understand } from "./understand";
import { outlook, skyText, type Forecast, type Warnings } from "./weather";
import { HERE, nextAsk, QUESTION, REGION_SHORT, type Ask, type Place, type Wishes } from "./wishes";

/** A route as it appears in the chat: only what its card needs, so the chat can be kept in the tab. */
export interface Card {
  id: string;
  drive: string | null;
  sky: string | null;
  why: string[];
  hot: boolean;
  note: string | null;
}
export interface Msg {
  me: boolean;
  text: string;
  cards?: Card[];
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
  found?: { routes: Fact[]; notes: string[] };
}
export interface World {
  trails: Trail[];
  traits: Traits;
  places: PlaceRow[];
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

const card = (p: Pick, w: Wishes): Card => ({ id: p.t.id, drive: driveText(p, w), sky: p.sky, why: p.why, hot: !!p.outlook?.hot, note: p.note });

/** What the app itself has to say about the results: what gave way, warnings, and what was not checked. */
export function notesFor(w: Wishes, m: Matches, s: { f: Forecast | null; w: Warnings | null }): string[] {
  const out: string[] = [];
  const day = w.day && w.day !== "any" ? w.day : null;
  if (m.picks.length && m.relaxed) out.push({ likes: "לא היה מסלול עם כל מה שרציתם לראות. אלה מתאימים בכל השאר.", time: "לא היה מסלול בדיוק באורך שביקשתם. אלה הקרובים אליו.", drive: "לא היה מסלול מתאים במרחק שביקשתם. אלה הקרובים ביותר.", level: "" }[m.relaxed]);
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
  const flat = (s: string) => s.replace(/["״'׳־-]/g, " ").replace(/\s+/g, " ");
  const known = flat(given);
  const COMMON = /^(מים|זורם|זורמים|יבש|קטן|קטנה|גדול|גדולה|יפה|אחד|אחר|אחרת|או|עם|לא|בלי|טבע|לאומי|שמורת|הנחל|מדברי|שופע|קריר|נעים|של|ליד|באזור|קרוב|קצר|קל)$/;
  for (const m of flat(say).matchAll(/(?:^|\s)[ובלמהכש]{0,2}(נחל|עין|קניון|מפל|מפלי|חורבת|גן לאומי|שמורת)\s+([א-ת]{2,})/g)) if (!COMMON.test(m[2]) && !known.includes(m[2])) return true;
  return false;
}
const SEE_PAGE = "על זה אני לא רוצה להתחייב. את הפרטים המדויקים רואים בעמוד של כל מסלול.";
const EMERGENCY = /(הלכנו|הלכתי|אנחנו|אני)\s+(לאיבוד|אבודים|אבוד|אבודה)|צריכ(ים|ה)? חילוץ|נפצע|הוכש|הכיש|התייבש|איבד(ה)? הכרה/;
const SOS = "במצב חירום מתקשרים למשטרה, 100, או למד״א, 101.";

const found = (m: Matches) =>
  !m.picks.length ? (m.heldBack ? "ליום הזה לא מצאתי מסלול בטוח. רוצים לנסות יום אחר?" : "לא מצאתי מסלול שמתאים לזה. אפשר להתרחק קצת, או לבחור אזור אחר?") : m.picks.length === 1 ? "מצאתי מסלול אחד שמתאים לכם." : "מצאתי כמה מסלולים שמתאימים לכם.";

/** The local questions, used only when the AI can't be reached. */
const LOCAL: Ask[] = ["place", "drive", "day", "level"];
const HELP = "עוד לא הבנתי. אפשר לכתוב למשל: ״אנחנו מכפר יונה, עד שעה נסיעה, משהו עם נוף בשבת״.";

/** The person said something: returns the chat with the answer in it. `heard` is called as soon as a recording is understood. */
export async function turn(said: { text: string } | { audio: string }, chat: Chat, world: World, heard: (text: string) => void = () => {}): Promise<Chat> {
  const { trails, traits, places, today, done, loved } = world;
  const byId = new Map(trails.map((t) => [t.id, t]));
  const typed = "text" in said ? said.text : null;
  const last = chat.log.findLast((m) => m.cards?.length)?.cards ?? [];
  const facts = (cards: Card[], w: Wishes) => cards.flatMap((c) => (byId.has(c.id) ? [factOf(byId.get(c.id)!, c, traits, w, done)] : []));

  const turns = chat.log.slice(-TURNS).map(({ me, text }) => ({ me, text }));
  const context = (w: Wishes) => ({ known: { ...w, place: w.place ? (w.place.name === HERE ? "known" : w.place.name) : undefined }, shown: facts(last, w) });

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
  const answer = (c: Partial<Chat>, m: Omit<Msg, "me">): Chat => ({ ...chat, ...c, log: [...chat.log, ...mine, { me: false, ...m, ...(sos.length || m.notes?.length ? { notes: [...sos, ...(m.notes ?? [])] } : {}) }] });

  let { w } = chat;
  let asked = chat.asked;
  let act = r?.act ?? "talk";
  const ai = !!r;

  if (r) {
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
    if (/^\s*(עוד|משהו אחר|אחרים|תראי? עוד|הצעות אחרות)/.test(words) && chat.queue.length) act = "more";
    else {
      const here = /(מהמיקום|מאיפה שאני|מכאן|ממני)/.test(words) ? await world.locate() : null;
      const patch = { ...understand(words, places, today, open), ...(here ? { place: here } : {}) };
      if (!Object.keys(patch).length) return answer({}, { text: HELP });
      w = mergeWishes(w, patch);
      if (open && chat.log.length) asked = [...asked, open];
      const next = nextAsk(w, asked);
      if (next && LOCAL.includes(next)) return answer({ w, asked }, { text: QUESTION[next] });
      act = "find";
    }
  }

  if (act === "talk") {
    const given = JSON.stringify([turns, words, context(w), weather]);
    return answer({ w }, { text: !r?.say ? HELP : madeUp(r.say, given) ? SEE_PAGE : r.say });
  }

  /** Lets Naomi phrase the answer over what was found; with no answer, or one with invented facts, the app says it plainly. */
  const phrase = async (cards: Card[], notes: string[], plain: string, extra: Fact = {}) => {
    if (!ai) return plain;
    const routes = facts(cards, w).map((f) => ({ ...f, ...extra }));
    try {
      const a = await world.ask({ turns: [...turns, { me: true, text: words }], ...context(w), ...weather, shown: [], found: { routes, notes } });
      return a.say && !madeUp(a.say, JSON.stringify([turns, words, routes, notes, context(w).known, weather])) ? a.say : plain;
    } catch {
      return plain;
    }
  };

  if (act === "about" && r?.about) {
    const t = search(trails, r.about)[0];
    if (!t) return answer({ w }, { text: await phrase([], [`אין באתר מסלול בשם ${r.about}`], `לא מצאתי באתר מסלול בשם ${r.about}. רוצים שאחפש משהו דומה?`) });
    const s = await world.sky();
    const day = w.day && w.day !== "any" ? w.day : null;
    const o = day ? outlook(t, traits[t.id.replace(/^osm-/, "")], day, s.f, s.w) : null;
    const from = t.start ?? t.center;
    const p: Pick = { t, score: 0, driveMin: w.place && from ? driveMinutes(w.place, from) : null, minutes: trailMinutes(t) ?? 0, why: [], sky: o?.row ? skyText(o.row) : null, outlook: o, note: t.safety ?? null };
    const c = card(p, w);
    const notes = o?.stop ? ["לא כדאי לצאת למסלול הזה ביום שבחרתם: צפוי שם גשם, סערה או שיטפון."] : day && (!s.f || !s.w) ? ["לא הצלחנו לבדוק את מזג האוויר והאזהרות. בדקו לפני היציאה."] : [];
    const story = await world.story(t.id);
    return answer({ w }, { text: await phrase([c], notes, `הנה מה שיש לי על ${t.nameHe}.`, story ? { "סיפור על המקום": story } : {}), cards: [c], notes });
  }

  if (act === "more" && chat.queue.length) {
    const cards = chat.queue.slice(0, STEP),
      queue = chat.queue.slice(STEP);
    return answer({ w, queue }, { text: await phrase(cards, [], "הנה עוד כמה."), cards, more: queue.length > 0 });
  }

  const s = await world.sky();
  const m = match(w, { trails, traits, forecast: s.f, warnings: s.w, today, done, loved });
  const all = m.picks.map((p) => card(p, w));
  const cards = all.slice(0, STEP),
    queue = all.slice(STEP);
  const notes = notesFor(w, m, s);
  return answer({ w, asked, queue }, { text: await phrase(cards, notes, found(m)), ...(cards.length ? { cards } : {}), notes, more: queue.length > 0 });
}
type Pick_<T, K extends keyof T> = { [P in K]?: T[P] };
