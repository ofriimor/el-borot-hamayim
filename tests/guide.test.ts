import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { localToTrail } from "@/lib/data";
import { GuideError, mergeWishes, readReply, type Reply } from "@/lib/guide/ask";
import { madeUp, NEW_CHAT, turn, type Said, type World } from "@/lib/guide/chat";
import { driveMinutes, match } from "@/lib/guide/match";
import { wav } from "@/lib/guide/record";
import { understand } from "@/lib/guide/understand";
import { inStreamBed, outlook, parseForecast, parseWarnings, speaksOf, type Forecast, type Warning } from "@/lib/guide/weather";
import { trailMinutes } from "@/lib/trailFacts";
import type { Trail, TrailData } from "@/lib/types";

const read = (p: string) => JSON.parse(fs.readFileSync(p, "utf8"));
const raw = read("data/compiled/trails.json");
const trails: Trail[] = [...(raw as TrailData).trails, ...raw.local.map(localToTrail)];
const traits = read("data/compiled/traits.json");
const places = read("data/places.json");
const today = "2026-12-23"; // Wednesday
const say = (q: string) => understand(q, places, today, null);
const trait = (t: Trail) => traits[t.id.replace(/^osm-/, "")];

/** The same sky everywhere, for four days. */
const sky = (rain: number[], code = 1250): Forecast => ({
  issued: "",
  days: ["2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26"],
  at: [[35.2, 31.8], [34.8, 30.6], [35.6, 32.9], [34.95, 29.6]].map((p) => ({ p: p as [number, number], h: 300, d: rain.map((r) => [12, 20, r, code, 0]) })),
});
const world = (forecast: Forecast | null, list: Warning[] | null = []) => ({ trails, traits, forecast, warnings: list && { list }, today });

describe("understanding a request", () => {
  it("reads a town, a drive, a day and a liking from one sentence", () => {
    const w = say("אני גרה בכפר יונה, רוצה טיול עד שעה נסיעה מפה עם נופים יפים בשבת");
    expect(w).toMatchObject({ place: { name: "כפר יונה" }, driveMin: 60, day: "2026-12-26", likes: ["view"] });
  });
  it("reads dates, levels and company", () => {
    expect(say("משהו קל עם ילדים מחר")).toMatchObject({ level: "easy", kids: true, day: "2026-12-24" });
    expect(say("אנחנו מבאר שבע, מסלול מעגלי ב-26/12")).toMatchObject({ loop: true, day: "2026-12-26", place: { name: "באר שבע" } });
  });
  it("makes nothing up from words that say nothing", () => {
    expect(say("שלום, מה נשמע")).toEqual({});
  });
  it("takes from the AI only what the app knows, and flags an unknown town", () => {
    const r = readReply({ place: "עיר שלא קיימת", day: "2020-01-01", likes: ["water"] }, places, today);
    expect(r.patch).toEqual({ likes: ["water"] });
    expect(r.unknownPlace).toBe("עיר שלא קיימת");
  });
  it("a new walking time replaces the whole old one", () => {
    expect(mergeWishes({ minMin: 240, maxMin: 600 }, { maxMin: 120 })).toEqual({ maxMin: 120 });
  });
});

describe("choosing a route", () => {
  const w = say("אני גרה בכפר יונה, רוצה טיול עד שעה נסיעה מפה עם נופים יפים בשבת");
  it("keeps every condition, and only day routes from the site", () => {
    const { picks, relaxed } = match({ ...w, level: "moderate", maxMin: 240 }, world(sky([0, 0, 0, 0])));
    expect(picks.length).toBeGreaterThan(2);
    expect(relaxed).toBeNull();
    for (const p of picks) {
      expect(trails).toContain(p.t);
      expect(p.driveMin).toBeLessThanOrEqual(60);
      expect(trailMinutes(p.t)!).toBeLessThanOrEqual(252);
      expect(p.why.length).toBeGreaterThan(0);
    }
  });
  it("says so when a wish had to give way", () => {
    expect(match({ regions: ["golan"], likes: ["sea"] }, world(null)).relaxed).toBe("likes");
  });
  it("never gives way on level, children or a named region", () => {
    for (const p of match({ regions: ["negev"], kids: true, likes: ["sea"], maxMin: 60 }, world(null)).picks) {
      expect(p.t.region).toBe("negev");
      expect(p.t.safety ?? "").not.toMatch(/יתד|סולמ|חבל/);
    }
  });
  it("never says army ground may be entered without coordination", () => {
    const army = trails.filter((t) => /שטח(י)? (אש|אימונים)/.test(t.safety ?? ""));
    const known = ["חורבת סומק", "נחל חדב", "נקודת גובה 400"];
    expect(army.map((t) => t.nameHe)).toEqual(expect.arrayContaining(known));
    for (const t of army) {
      expect(t.safety, t.nameHe).toContain(known.includes(t.nameHe) ? "צריך תיאום מראש ואישור מצה״ל בכל יום, גם בשבת ובחג" : "לא נכנסים לשטח אש בלי תיאום ואישור מראש, גם בשבת ובחג");
      expect(t.safety).not.toMatch(/רק ב|בימי חול|או בתיאום/);
    }
  });
  it("never offers army ground, on any day", () => {
    const army = trails.filter((t) => /שטח(י)? (אש|אימונים)/.test(t.safety ?? ""));
    expect(army.length).toBeGreaterThan(0);
    for (const day of ["2026-12-24", "2026-12-26", "any", undefined]) expect(match({ day }, { ...world(null), trails: army }).picks).toEqual([]);
  });
  it("estimates a drive in round numbers", () => {
    expect(driveMinutes({ lat: 32.085, lon: 34.782 }, [35.214, 31.768])).toBeGreaterThanOrEqual(50);
    expect(driveMinutes({ lat: 32.085, lon: 34.782 }, [35.214, 31.768]) % 10).toBe(0);
  });
});

describe("weather and floods", () => {
  const canyon = trails.find((t) => t.region === "deadsea" && inStreamBed(t, trait(t)))!;
  const flood: Warning = { area: "south", kind: "flood", title: "", text: "אזהרה מפני שיטפונות בנחלי הדרום ומדבר יהודה ב-25/12" };

  it("keeps people out of desert streams when it rains, the day after too", () => {
    expect(outlook(canyon, trait(canyon), "2026-12-24", sky([0, 6, 0, 0]), { list: [] }).stop).toBe("flood-risk");
    expect(outlook(canyon, trait(canyon), "2026-12-25", sky([0, 6, 0, 0]), { list: [] }).stop).toBe("flood-risk");
    expect(outlook(canyon, trait(canyon), "2026-12-26", sky([0, 6, 0, 0]), { list: [] }).stop).toBeNull();
  });
  it("obeys a flood warning even under a dry forecast, on its own day", () => {
    expect(outlook(canyon, trait(canyon), "2026-12-25", sky([0, 0, 0, 0]), { list: [flood] }).stop).toBe("flood-warning");
    expect(speaksOf(flood, "2026-12-26")).toBe(false);
    expect(speaksOf({ ...flood, text: "אזהרה מפני שיטפונות" }, "2026-12-26")).toBe(true);
  });
  it("never offers a stream bed on a wet desert day", () => {
    const { picks, heldBack } = match({ regions: ["negev", "arava", "deadsea"], day: "2026-12-24" }, world(sky([0, 8, 0, 0], 1140)));
    expect(heldBack).toBeGreaterThan(5);
    for (const p of picks) expect(inStreamBed(p.t, trait(p.t))).toBe(false);
  });
  it("claims nothing about a day outside the forecast", () => {
    const p = match({ day: "2027-02-06" }, world(sky([0, 0, 0, 0]))).picks[0];
    expect(p.sky).toBeNull();
  });
  it("knows the famous canyons as stream beds", () => {
    for (const n of trails.filter((t) => /הקניון האדום|נחל ערוגות|נחל דוד/.test(t.nameHe) && t.id.startsWith("osm-"))) expect([n.nameHe, inStreamBed(n, trait(n))]).toEqual([n.nameHe, true]);
  });
  it("reads the service's files", () => {
    const at = (d: string, h: string, t: number, r: number, c: number) => `<Forecast><ForecastTime>${d} ${h}:00:00</ForecastTime><Temperature>${t}</Temperature><HeatStressLevel>0</HeatStressLevel><Rain>${r}</Rain><WeatherCode>${c}</WeatherCode></Forecast>`;
    const xml = `<X><IssueDateTime>now</IssueDateTime><Location><LocationMetaData><DisplayLat>31.7</DisplayLat><DisplayLon>35.2</DisplayLon><DisplayHeight>780</DisplayHeight></LocationMetaData><LocationData>${at("2026-12-22", "14", 9, 9, 1140)}${at("2026-12-23", "02", 4, 1.5, 1140)}${at("2026-12-23", "08", 11, 0, 1250)}${at("2026-12-23", "14", 18, 0.4, 1530)}</LocationData></Location></X>`;
    const f = parseForecast(xml, today);
    expect(f.days).toEqual(["2026-12-22", today]); // yesterday's rain matters in the desert
    expect(f.at[0].d[0]![2]).toBe(9);
    expect(f.at[0].d[1]).toEqual([11, 18, 1.9, 1530, 0]);
    const rss = `<channel><item><title>&#1490;&#1513;&#1501;</title><description>&lt;p&gt;חשש לשיטפונות ב-23/12&lt;/p&gt;</description></item><item><title>x</title><description>אזהרה לתעופה</description></item></channel>`;
    expect(parseWarnings(rss, "south", "flood")).toEqual([{ area: "south", kind: "flood", title: "גשם", text: "חשש לשיטפונות ב-23/12" }]);
  });
});

it("writes a WAV a machine can read", () => {
  const b = wav(new Float32Array([0, 1, -1]));
  expect(b.length).toBe(50);
  expect(String.fromCharCode(...b.slice(0, 4), ...b.slice(8, 12))).toBe("RIFFWAVE");
});

describe("the chat", () => {
  const seen: Said[] = [];
  const dry = sky([0, 0, 0, 0]);
  /** Stands in for Gemini: answers come from a list, in order. */
  const at = (answers: (Partial<Reply> | "down")[], over: Partial<World> = {}): World => {
    seen.length = 0;
    return {
      trails, traits, places, today,
      done: new Set(), loved: new Set(),
      sky: async () => ({ f: dry, w: { list: [] } }),
      locate: async () => null,
      story: async () => null,
      ask: async (s) => {
        seen.push(s);
        const a = answers.shift() ?? "down";
        if (a === "down") throw new GuideError("failed");
        return { patch: {}, clear: [], ...a };
      },
      ...over,
    };
  };
  const home = { name: "כפר יונה", lat: 32.315, lon: 34.932 };

  it("just talks when there is nothing to look up", async () => {
    const c = await turn({ text: "מה לקחת למדבר?" }, NEW_CHAT, at([{ act: "talk", say: "הרבה מים וכובע." }]));
    expect(c.log).toEqual([{ me: true, text: "מה לקחת למדבר?" }, { me: false, text: "הרבה מים וכובע." }]);
  });
  it("finds routes itself, and tells Naomi only about those", async () => {
    const c = await turn({ text: "בשבת, נוף" }, { ...NEW_CHAT, w: { place: home, driveMin: 60 } }, at([{ act: "find", say: "רגע", patch: { day: "2026-12-26", likes: ["view"] } }, { say: "הראשון נהדר." }]));
    const a = c.log.at(-1)!;
    expect(a.text).toBe("הראשון נהדר.");
    expect(a.cards).toHaveLength(3);
    expect(seen).toHaveLength(2);
    expect(seen[0].found).toBeUndefined();
    expect(seen[0].shown).toEqual([]);
    expect(seen[1].found!.routes.map((r) => r["שם"])).toEqual(a.cards!.map((x) => trails.find((t) => t.id === x.id)!.nameHe));
  });
  it("keeps what was plainly said even if the AI missed it", async () => {
    const all = ["golan", "galilee", "valleys", "coast", "jerusalem", "shfela", "deadsea", "negev", "arava"] as const;
    expect(readReply({ regions: [...all] }, places, today).patch.regions).toBeUndefined();
    const c = await turn({ text: "משהו עם מים מחר, לא באזור ירושלים" }, { ...NEW_CHAT, w: { place: home, driveMin: 60 } }, at([{ act: "find", say: "", patch: { likes: ["water"] } }, { say: "הנה." }]));
    expect(c.w).toMatchObject({ day: "2026-12-24", avoid: ["jerusalem"] });
    const d = await turn({ text: "כבר היינו בראשון, משהו אחר" }, c, at(["down"]));
    expect(d.w).toMatchObject({ day: "2026-12-24", skip: [c.log.at(-1)!.cards![0].id] });
  });
  it("searches again when the wishes change, instead of showing what was waiting", async () => {
    const w = { place: { name: "כפר סבא", lat: 32.175, lon: 34.907 }, driveMin: 60 };
    for (const act of ["more", "talk"] as const) {
      const one = await turn({ text: "תמצאי לי" }, { ...NEW_CHAT, w }, at([{ act: "find", say: "" }, { say: "הנה." }]));
      const two = await turn({ text: "אזורים אחרים" }, one, at([{ act, say: "", patch: { avoid: ["jerusalem"] } }, { say: "הנה." }]));
      const shown = two.log.at(-1)!.cards!.concat(two.queue).map((x) => trails.find((t) => t.id === x.id)!.region);
      expect(shown.length).toBeGreaterThan(0);
      expect(shown).not.toContain("jerusalem");
    }
    expect(madeUp("מתאים ליום שמש נעים", "סובב תל גזר")).toBe(true);
    expect(madeUp("יהיה יום שמשי", "18° עד 22°, בהיר")).toBe(false);
  });
  it("remembers the routes it showed, for questions about them", async () => {
    const w = at([{ act: "find", say: "", patch: { regions: ["golan"] } }, { say: "הנה." }, { act: "talk", say: "הראשון." }]);
    const one = await turn({ text: "גולן" }, NEW_CHAT, w);
    await turn({ text: "איזה מהם קצר?" }, one, w);
    expect(seen[2].shown).toHaveLength(3);
    expect(seen[2].turns.at(-1)).toEqual({ me: true, text: "איזה מהם קצר?" });
  });
  it("replaces an answer with invented facts", async () => {
    const c = await turn({ text: "גולן" }, NEW_CHAT, at([{ act: "find", say: "", patch: { regions: ["golan"] } }, { say: "לכו לנחל ברבורים, רק 17.3 ק״מ." }]));
    expect(c.log.at(-1)!.text).toBe("מצאתי כמה מסלולים שמתאימים לכם: בגולן והחרמון.");
    expect(madeUp("כדאי לצאת לנחל דמיוני", "נחל ערוגות")).toBe(true);
    expect(madeUp("בנחל ערוגות יש 5 ק״מ", "נחל ערוגות 5 ק״מ")).toBe(false);
    expect(madeUp("תיהנו מנחל זורם ומהרבה צל", "")).toBe(false);
  });
  it("looks up a route someone asks about", async () => {
    const c = await turn({ text: "ספרי לי על נחל ערוגות" }, NEW_CHAT, at([{ act: "about", about: "נחל ערוגות", say: "" }, { say: "מסלול יפה." }]));
    expect(trails.find((t) => t.id === c.log.at(-1)!.cards![0].id)!.nameHe).toContain("ערוגות");
  });
  it("never sends where someone stands", async () => {
    const c = await turn({ text: "מהמיקום שלי" }, NEW_CHAT, at([{ act: "find", here: true, say: "" }, { say: "הנה." }], { locate: async () => ({ name: "כאן", lat: 32.01234, lon: 34.98765 }) }));
    expect(c.log.at(-1)!.cards![0].drive).toContain("מכאן");
    const sent = JSON.stringify(seen);
    expect(sent).not.toMatch(/32\.01|34\.98|נסיעה/);
  });
  it("keeps the conversation going without the AI", async () => {
    let c = NEW_CHAT;
    for (const t of ["אני גרה בכפר יונה", "עד שעה", "שבת", "קל"]) c = await turn({ text: t }, c, at([]));
    expect(c.w).toMatchObject({ place: { name: "כפר יונה" }, driveMin: 60, day: "2026-12-26", level: "easy" });
    expect(c.log.at(-1)!.cards!.length).toBeGreaterThan(0);
    expect((await turn({ text: "בלה בלה" }, NEW_CHAT, at([]))).log.at(-1)!.text).toContain("עוד לא הבנתי");
  });
  describe("by herself, without the AI", () => {
    const talk = async (...lines: string[]) => {
      let c = NEW_CHAT;
      for (const t of lines) c = await turn({ text: t }, c, at([]));
      return { c, a: c.log.at(-1)!, names: (c.log.at(-1)!.cards ?? []).map((x) => trails.find((t) => t.id === x.id)!.nameHe) };
    };
    const eilat = ["אילת", "חצי שעה", "שבת", "קל", "מסלול של שעתיים גג"];
    it("follows the conversation that used to get stuck", async () => {
      const { c, a } = await talk(...eilat, "אפשר חבחור מסלול רחוק יותר אבל עדיין באילת");
      expect(c.log.map((m) => m.text).join()).not.toContain("לא הבנתי");
      expect(c.w).toMatchObject({ place: { name: "אילת" }, driveMin: 60, maxMin: 120, level: "easy" });
      expect(a.cards![0].driveMin).toBeGreaterThan(30);
    });
    it("takes a yes, a no and a whatever", async () => {
      expect((await talk(...eilat, "כן")).a.cards!.length).toBeGreaterThan(0);
      expect((await talk(...eilat, "לא")).a.text).toContain("מה לשנות");
      expect((await talk("משהו באילת", "לא משנה", "לא יודעת")).a.cards!.length).toBeGreaterThan(0);
      const { c, a } = await talk("קשה מאוד מעגלי עם כלב באזור ירושלים", "מחר");
      if (!a.cards) expect((await turn({ text: "כן" }, c, at([]))).log.at(-1)!.cards!.length).toBeGreaterThan(0);
    });
    it("answers about the routes on the screen", async () => {
      const { a, names } = await talk(...eilat);
      expect(a.cards!.length).toBe(3);
      expect((await talk(...eilat, "ספרי לי על השני")).names).toEqual([names[1]]);
      expect((await talk(...eilat, "איזה הכי קצר?")).names).toHaveLength(1);
      expect((await talk(...eilat, "יש שם מים?")).a.text).toContain(names[0]);
    });
    it("tells where they are from where they want to go", async () => {
      const { c } = await talk("אני בתל אביב ורוצה לטייל באילת");
      expect(c.w).toMatchObject({ place: { name: "תל אביב" }, near: { name: "אילת" } });
      expect((await talk("דרום")).c.w.place).toBeUndefined();
    });
    describe("takes no for an answer", () => {
      const kfarSaba = ["טיול מעגלי קצר בשבת עד 40-50 דקות נסיעה מכפר סבא", "בינוני כזה אבל לא נעולה על זה, גמישה"];
      const regions = (a: { cards?: { id: string }[] }) => (a.cards ?? []).map((x) => trails.find((t) => t.id === x.id)!.region);
      it("reads the whole first request, short walk included", async () => {
        const { c, a } = await talk(...kfarSaba);
        expect(c.w).toMatchObject({ place: { name: "כפר סבא" }, driveMin: 50, loop: true, maxMin: 120, level: "moderate", anyLevel: true, day: "2026-12-26" });
        for (const x of a.cards!) expect(trailMinutes(trails.find((t) => t.id === x.id)!)!).toBeLessThanOrEqual(126);
      });
      it.each(["לא באיזור ירושלים", "לא באזור ירושלים או הרי יהודה, אזורים אחרים", "אמרתי *לא* ליד ירושלים", "כל דבר חוץ מירושלים", "ממש לא ירושלים!!", "משהו אחר, לא בירושלים", "אפשר בלי הרי יהודה?", "אל תציעי לי את ירושלים", "נמאס לי מירושלים"])("%s", async (no) => {
        const { c, a } = await talk(...kfarSaba, "עוד הצעות", no);
        expect(a.cards!.length).toBeGreaterThan(0);
        expect(regions(a)).not.toContain("jerusalem");
        expect(c.w.near).toBeUndefined();
        expect(c.w).toMatchObject({ place: { name: "כפר סבא" }, driveMin: 50 });
        // And it holds for the rest of the conversation, "more" included.
        for (const next of ["עוד הצעות", "קצר יותר", "מחר"]) expect(regions((await turn({ text: next }, c, at([]))).log.at(-1)!)).not.toContain("jerusalem");
      });
      it("until the place is asked for after all", async () => {
        const { c, a } = await talk(...kfarSaba, "לא ליד ירושלים", "בעצם כן ליד ירושלים");
        expect(c.w.avoid).toBeUndefined();
        expect(regions(a)).toContain("jerusalem");
      });
      it("tells a refusal from words that only sound like one", async () => {
        expect((await talk(...kfarSaba, "לא רחוק מנתניה")).c.w).toMatchObject({ place: { name: "נתניה" } });
        expect((await talk(...kfarSaba, "למה לא בגולן?")).c.w.regions).toEqual(["golan"]);
        expect((await talk("אנחנו מרעננה", "לא יותר משעה נסיעה")).c.w.driveMin).toBe(60);
        expect((await talk("לא בירושלים אלא בגליל")).c.w).toMatchObject({ regions: ["galilee"], avoid: ["jerusalem"] });
        expect((await talk("משהו בצפון אבל לא בגולן")).c.w.regions).toEqual(["galilee", "valleys"]);
      });
      it("days, sights, home towns and routes already walked", async () => {
        expect((await talk(...kfarSaba, "לא בשבת")).a.text).toBe("לאיזה יום?");
        expect((await talk(...kfarSaba, "לא בשבת, ביום ראשון")).c.w.day).toBe("2026-12-27");
        expect((await talk("אנחנו מחיפה, לא בא לי ים ולא מדבר")).c.w).toMatchObject({ place: { name: "חיפה" }, avoid: ["negev", "arava", "deadsea"] });
        expect((await talk(...kfarSaba, "לא מכפר סבא, מחיפה")).c.w.place!.name).toBe("חיפה");
        const { a } = await talk(...kfarSaba);
        expect((await talk(...kfarSaba, "לא רוצה את הראשון")).a.cards!.map((x) => x.id)).not.toContain(a.cards![0].id);
      });
      it("owns up to a wrong answer, and says what she understood", async () => {
        expect((await talk(...kfarSaba, "זה לא מה שביקשתי")).a.text).toMatch(/סליחה.*כפר סבא/);
        expect((await talk(...kfarSaba.slice(0, 1), "בינוני", "זה לא מה שביקשתי, רציתי קצר")).c.w.maxMin).toBe(120);
      });
    });
    it("answers what to take, and never repeats the same shrug", async () => {
      expect((await talk("מה כדאי לקחת ליום במדבר?")).a.text).toContain("ליטר");
      const { c } = await talk("בלה", "בלה", "בלה");
      const said = c.log.filter((m) => !m.me).map((m) => m.text);
      expect(said[1]).not.toBe(said[0]);
      expect(said[2]).not.toBe(said[1]);
    });
  });
  it("gives the emergency numbers whatever else is said", async () => {
    const c = await turn({ text: "הלכנו לאיבוד בנחל" }, NEW_CHAT, at([{ act: "talk", say: "אני איתכם." }]));
    expect(c.log.at(-1)!.notes![0]).toContain("100");
  });
  it("says the weather was not checked when it wasn't", async () => {
    const c = await turn({ text: "גולן בשבת" }, NEW_CHAT, at([{ act: "find", say: "", patch: { regions: ["golan"], day: "2026-12-26" } }, "down"], { sky: async () => ({ f: null, w: null }) }));
    expect(c.log.at(-1)!.notes!.join()).toContain("לא הצלחנו לקבל תחזית");
  });
});

describe("a trip of several days", () => {
  const nights = read("data/compiled/nights.json");
  const off = { trails, traits, places, nights, today, done: new Set<string>(), loved: new Set<string>(), sky: async () => ({ f: null, w: null }), locate: async () => null, story: async () => null, ask: async () => { throw new GuideError("off"); } } as unknown as World;
  const talk = async (lines: string[], w = off) => {
    let c = NEW_CHAT;
    for (const q of lines) c = await turn({ text: q }, c, w);
    return c;
  };
  const golan = trails.find((t) => t.id === "golan-trail")!;

  it("divides the whole Golan Trail into the days asked for, in order", async () => {
    const p = (await talk(["לתכנן את שביל הגולן ב־6 ימים"])).plan!;
    expect(p.days).toHaveLength(6);
    expect(p.km).toBe(Math.round(golan.segments.reduce((a, s) => a + s.computedKm!, 0)));
    p.days.slice(1).forEach((d, i) => expect(d.title.startsWith(p.days[i].title.split(" – ")[1])).toBe(true));
  });
  it("names only camps that are mapped", async () => {
    const known = JSON.stringify([golan.segments.map((s) => s.way), nights]);
    for (const d of (await talk(["שביל הגולן ב-6 ימים"])).plan!.days) for (const c of d.camps) expect(known).toContain(c.split(",")[0].replace(/"/g, '\\"'));
  });
  it("answers about sleeping and packing for this very trip", async () => {
    const c = await talk(["שביל הגולן 6 ימים, יוצאים ב-10 בינואר", "איפה ישנים?", "מה לארוז?"]);
    expect(c.plan!.days[0].date).toBe("2027-01-10");
    expect(c.log[3].text).toMatch(/לילה 1: .*פלס/);
    expect(c.log[5].text).toMatch(/3 ליטר[\s\S]*שק שינה חם[\s\S]*אריזה/);
  });
  it("makes shorter days, the other direction, and only as much as fits", async () => {
    const c = await talk(["שביל הגולן ב-6 ימים", "ימים קצרים יותר"]);
    const longest = (p: { days: { min: number }[] }) => Math.max(...p.days.map((d) => d.min));
    expect(longest(c.log[3].plan!)).toBeLessThan(longest(c.log[1].plan!));
    const back = (await talk(["שביל הגולן ב-6 ימים", "הפוך"])).plan!;
    expect(back.days[0].title).toMatch(/^עין עקב/);
    const three = (await talk(["שביל הגולן ב-3 ימים"])).plan!;
    expect(three.days).toHaveLength(3);
    expect(three.km).toBeLessThan(80);
    expect(three.notes[0]).toMatch(/לא נכנס/);
  });
  it("starts where asked, and strings day routes together when there is no long trail", async () => {
    const south = (await talk(["שביל ישראל בנגב, שבוע"])).plan!;
    expect(south.days[0].href).not.toBe("/trails/israel-national-trail/1");
    const eilat = (await talk(["טיול של 3 ימים באילת"])).plan!;
    expect(eilat.days).toHaveLength(3);
    expect(new Set(eilat.days.map((d) => d.href)).size).toBe(3);
  });
  it("follows the AI, and drops only the lines it made up", async () => {
    let n = 0;
    const ai = { ...off, ask: async () => (n++ ? { patch: {}, clear: [], say: "שורה אחת.\nשורה שנייה.\nישנים בחניון דמיוני.\nשורה רביעית." } : { act: "plan", plan: { trail: "שביל הגולן", days: 5 }, patch: {}, clear: [], say: "" }) } as unknown as World;
    const c = await talk(["בא לנו משהו ארוך בגולן"], ai);
    expect(c.plan!.days).toHaveLength(5);
    expect(c.log[1].text).toBe("שורה אחת.\nשורה שנייה.\nשורה רביעית.");
  });
  it("never passes on advice to camp just anywhere, and keeps the date that was said", async () => {
    let n = 0;
    const ai = { ...off, ask: async () => (n++ ? { patch: {}, clear: [], say: "בלילה השלישי כדאי להקים אוהל בשטח באישור." } : { act: "plan", plan: { trail: "שביל הגולן" }, patch: {}, clear: [], say: "" }) } as unknown as World;
    const c = await talk(["שביל הגולן, יוצאים ב-10 בינואר"], ai);
    expect(c.log[1].text).not.toMatch(/בשטח/);
    expect(c.plan!.days[0].date).toBe("2027-01-10");
  });
  it("keeps finding day hikes afterwards", async () => {
    const c = await talk(["שביל הגולן ב-6 ימים", "אני מכפר יונה, טיול בשבת עד שעה נסיעה, קל"]);
    expect(c.log[3].plan).toBeUndefined();
  });
});
