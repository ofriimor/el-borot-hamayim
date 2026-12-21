import { describe, expect, it } from "vitest";
import { computeProgress, localToTrail } from "../src/lib/data";
import { applyFilters, EMPTY_FILTERS, tabFilter } from "../src/lib/filters";
import { lineFeatures, pointFeatures, trailStatus } from "../src/lib/mapFeatures";
import { potentialPoints, scoreFor, segmentKm, trailValue } from "../src/lib/rewards";
import { distanceFact, durationText, walkingMinutes } from "../src/lib/trailFacts";
import type { Activity, Trail } from "../src/lib/types";

const trail = (id: string, segs: { km: number | null; d?: "easy" | "moderate" }[], extra: Partial<Trail> = {}): Trail => ({
  id, nameHe: id, nameEn: null, kind: "long-distance", curated: true, region: "golan",
  official: { distanceKm: null }, sources: [], safety: null, osm: null, computedKm: null, bbox: null, lines: [], segmentsNote: null, verifiedAt: "2026-12-20",
  segments: segs.map((s, i) => ({ id: `${id}-${i + 1}`, n: i + 1, nameHe: `s${i + 1}`, difficulty: s.d ?? null, difficultyNote: null, officialKm: s.km, computedKm: null, lines: [], bbox: null, geometrySource: null })),
  ...extra,
});
let n = 0;
const act = (date: string, segmentIds: string[], extra: Partial<Activity> = {}): Activity => ({
  id: `a${++n}`, createdAt: n, updatedAt: n, date, title: null, segmentIds, durationMin: null, distanceKm: null, notes: "", rating: null, companions: "", photoIds: [], source: "quick", track: null, ...extra,
});

describe("expected vs earned backpacks", () => {
  const t = trail("r", [{ km: 10, d: "moderate" }, { km: 5 }]);
  it("shows the full potential before any mark (Ramon showed 0 before)", () => {
    expect(trailValue(t)).toBe(75 + 33);
    expect(potentialPoints(t, new Set())).toBe(108);
  });
  it("earned + remaining potential = value", () => {
    const p = computeProgress([t], [act("2026-01-01", ["r-1"])]);
    expect(p.totalPoints).toBe(75);
    expect(potentialPoints(t, p.completedSegments)).toBe(33);
  });
  it("never scores a segment twice; repeats earn nothing", () => {
    const p = computeProgress([t], [act("2026-01-01", ["r-1"]), act("2026-02-01", ["r-1", "r-2"])]);
    expect(p.totalPoints).toBe(108);
    expect(p.ledger.filter((x) => x.segmentId === "r-1")).toHaveLength(1);
  });
  it("un-completing moves the first completion to the next hike, keeping other achievements", () => {
    const a1 = act("2026-01-01", ["r-1"]);
    const a2 = act("2026-03-01", ["r-1"]);
    const before = computeProgress([t], [a1, a2]);
    expect(before.firstCompletion.get("r-1")?.activityId).toBe(a1.id);
    const after = computeProgress([t], [a2]);
    expect(after.firstCompletion.get("r-1")?.activityId).toBe(a2.id);
    expect(after.totalPoints).toBe(75);
    expect(computeProgress([t], []).totalPoints).toBe(0);
  });
  it("is stable when data updates add a segment length", () => {
    const t2 = trail("r", [{ km: 10, d: "moderate" }, { km: 6 }]);
    const acts = [act("2026-01-01", ["r-2"])];
    expect(computeProgress([t], acts).totalPoints).toBe(33);
    expect(computeProgress([t2], acts).totalPoints).toBe(39);
  });
});

describe("segment length quality", () => {
  it("even split is flagged as an estimate, never as measured", () => {
    const g = trail("golan", Array.from({ length: 13 }, () => ({ km: null })), { official: { distanceKm: 120 } });
    g.segments.forEach((s) => (s.kmQuality = "estimate"));
    expect(segmentKm(g.segments[0], g)).toBe(9.2);
    expect(g.segments[0].kmQuality).toBe("estimate");
  });
  it("uses measured geometry before any estimate", () => {
    const t = trail("x", [{ km: null }]);
    t.segments[0].computedKm = 3.4;
    expect(segmentKm(t.segments[0], t)).toBe(3.4);
    expect(scoreFor(t.segments[0], t).total).toBe(22);
  });
});

describe("local routes", () => {
  it("v2 records keep km, marking, start kind and aliases", () => {
    const t = localToTrail({ id: 42, n: "עין כפירה", c: [35.1, 31.8], km: 1.2, rt: 0, sk: "start", mk: { s: ["#fff", "#2E7D32", "#fff"], he: "לבן-ירוק-לבן" }, dup: [77] });
    expect(t.computedKm).toBe(1.2);
    expect(t.startKind).toBe("start");
    expect(t.marking?.he).toBe("לבן-ירוק-לבן");
    expect(t.aliases).toContain("osm-77-1");
    expect(distanceFact(t)).toEqual({ km: 1.2, q: "geometry" });
  });
  it("long local loops are multi-day, not day routes", () => {
    const t = localToTrail({ id: 6148296, n: "טבעת רמון", c: [34.8, 30.6], km: 125, rt: 1, sk: "onroute" });
    expect(t.multiDay).toBe(true);
    expect(tabFilter([t], "day", computeProgress([t], [])).length).toBe(0);
    expect(durationText(t)).toMatch(/ימי הליכה/);
  });
  it("legacy v1 records still load", () => {
    const t = localToTrail({ id: 5, n: "ישן", c: [35, 32], km: null, rt: 0, en: "Old", col: "red", img: null });
    expect(t.nameHe).toBe("ישן");
    expect(t.computedKm).toBeNull();
  });
});

describe("search and tabs", () => {
  const a = trail("golan", [{ km: 10 }], { alt: ["Golan Trail"], kind: "long-distance" });
  const b = localToTrail({ id: 9, n: "נחל עמוד", c: [35.5, 32.9], km: 7, rt: 0, alt: ["Nahal Amud"] });
  const p = computeProgress([a, b], [act("2026-01-01", ["golan-1"])]);
  it("finds by alternative and English names", () => {
    expect(applyFilters([a, b], { ...EMPTY_FILTERS, q: "nahal amud" }, p).map((t) => t.id)).toEqual([b.id]);
    expect(applyFilters([a, b], { ...EMPTY_FILTERS, q: "golan trail" }, p).map((t) => t.id)).toEqual(["golan"]);
  });
  it("tabs split day/long and done/todo", () => {
    expect(tabFilter([a, b], "day", p).map((t) => t.id)).toEqual([b.id]);
    expect(tabFilter([a, b], "long", p).map((t) => t.id)).toEqual(["golan"]);
    expect(tabFilter([a, b], "done", p).map((t) => t.id)).toEqual(["golan"]);
    expect(tabFilter([a, b], "todo", p).map((t) => t.id)).toEqual([b.id]);
  });
});

describe("map features", () => {
  const t = trail("m", [{ km: 1 }, { km: 1 }], { start: [35, 32], lines: [[[35, 32], [35.01, 32]]] });
  it("two states: done only when every segment is done", () => {
    expect(trailStatus(t, new Set())).toBe("todo");
    expect(trailStatus(t, new Set(["m-1"]))).toBe("todo");
    expect(trailStatus(t, new Set(["m-1", "m-2"]))).toBe("done");
  });
  it("progress-only mode hides untouched routes", () => {
    expect(pointFeatures([t], new Set(), true).features).toHaveLength(0);
    expect(pointFeatures([t], new Set(["m-1", "m-2"]), true).features).toHaveLength(1);
    expect(lineFeatures([t], new Set(), false).features).toHaveLength(1);
  });
});

describe("walking time", () => {
  it("4 km/h plus 10 min per 100 m", () => {
    expect(walkingMinutes(8, 300)).toBe(150);
    expect(walkingMinutes(null, 300)).toBeNull();
  });
});

describe("stored awards", () => {
  it("honours the award recorded on the activity even after the model or data changes", async () => {
    const { scoreSegment } = await import("../src/lib/rewards");
    const t = trail("s", [{ km: 10 }]);
    const recorded = { ...scoreSegment(10, null, 0), total: 999 };
    const p = computeProgress([t], [act("2026-01-01", ["s-1"], { awards: [{ segmentId: "s-1", breakdown: recorded }] })]);
    expect(p.totalPoints).toBe(999);
  });
});

describe("journal naming", () => {
  it("names one segment as that segment, never as the whole trail", async () => {
    const { labelActivity } = await import("../src/lib/journal");
    const { buildIndex } = await import("../src/lib/data");
    const g = trail("golan", [{ km: 9 }, { km: 8 }, { km: 7 }, { km: 10 }]);
    g.segments[3].nameHe = "מג׳דל שמס – מסעדה";
    const idx = buildIndex([g]);
    expect(labelActivity(act("2026-12-21", ["golan-4"]), idx, [g])).toMatchObject({ title: "golan", sub: "מקטע 4 · מג׳דל שמס – מסעדה" });
    expect(labelActivity(act("2026-12-21", ["golan-1", "golan-3"]), idx, [g]).sub).toBe("מקטעים 1, 3");
    expect(labelActivity(act("2026-12-21", g.segments.map((s) => s.id), { wholeTrailId: "golan" }), idx, [g]).sub).toBe("כל השביל");
  });
  it("whole-trail completion does not re-award segments already completed", async () => {
    const { awardsFor } = await import("../src/lib/rewards");
    const { buildIndex } = await import("../src/lib/data");
    const g = trail("golan", [{ km: 9 }, { km: 8 }]);
    const w = awardsFor(["golan-1", "golan-2"], new Set(["golan-1"]), buildIndex([g]));
    expect(w.map((x) => x.segmentId)).toEqual(["golan-2"]);
  });
});

import { computeAchievements } from "../src/lib/achievements";
import { TABS } from "../src/lib/filters";
import { hoursText } from "../src/lib/trailFacts";

describe("v5 passport and browsing", () => {
  it("has at most six achievements, each with a rule", () => {
    const p = computeProgress([], []);
    const list = computeAchievements([], [], p);
    expect(list.length).toBeLessThanOrEqual(6);
    for (const a of list) expect(a.requirement.length).toBeGreaterThan(3);
    expect(list.every((a) => !a.earned)).toBe(true);
  });
  it("offers only day routes and long trails as tabs", () => {
    expect(TABS.map((t) => t.v)).toEqual(["day", "long"]);
  });
  it("formats hour estimates", () => {
    expect(hoursText(0.4)).toBe("30 דק׳");
    expect(hoursText(2.5)).toBe("2:30 ש׳");
    expect(hoursText(3)).toBe("3 ש׳");
    expect(hoursText(null)).toBeNull();
  });
});

import { splitFact } from "../src/lib/trailFacts";
describe("v7", () => {
  it("splits duration facts into an LTR number and a short unit", () => {
    expect(splitFact("כ־45–60 ימי הליכה")).toEqual({ num: "45–60", unit: "ימים" });
    expect(splitFact("7-9 ימים עם תרמיל")).toEqual({ num: "7–9", unit: "ימים" });
    expect(splitFact("כ־3:30 שעות")).toEqual({ num: "3:30", unit: "שעות" });
  });
});
