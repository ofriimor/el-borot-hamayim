import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { localToTrail } from "@/lib/data";
import { mergeWishes, readReply } from "@/lib/guide/ask";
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
  it("offers army ground only on a Saturday", () => {
    const army = (day: string) => match({ day }, { ...world(null), trails: trails.filter((t) => /שטח אש/.test(t.safety ?? "")) }).picks.length;
    expect(army("2026-12-24")).toBe(0);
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
