import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { computeProgress, localToTrail } from "../src/lib/data";
import { fitLine, stampFor, stampsOf, twoLines } from "../src/lib/stamps";
import type { Activity, Trail, TrailData } from "../src/lib/types";

const data = JSON.parse(readFileSync("data/compiled/trails.json", "utf8")) as TrailData;
const trails: Trail[] = [...data.trails, ...data.local!.map(localToTrail)];
const hike = (id: string, date: string, segmentIds: string[]): Activity => ({ id, createdAt: 1, updatedAt: 1, date, title: null, segmentIds, durationMin: null, distanceKm: null, notes: "", rating: null, companions: "", photoIds: [], source: "manual", track: null });
const day = trails.find((t) => t.kind === "local")!;
const long = trails.find((t) => t.id === "golan-trail")!;

describe("passport stamps", () => {
  it("one for every route walked, newest first; a long trail has one that says how much was walked", () => {
    const acts = [hike("a", "2026-01-02", [day.segments[0].id]), hike("b", "2026-02-02", [long.segments[0].id]), hike("c", "2026-03-02", [long.segments[1].id])];
    const s = stampsOf(trails, computeProgress(trails, acts));
    expect(s.map((x) => [x.id, x.date, x.part])).toEqual([
      ["golan-trail", "2026-03-02", `2 מתוך ${long.segments.length} מקטעים`],
      [day.id, "2026-01-02", null],
    ]);
  });
  it("none without a hike", () => expect(stampsOf(trails, computeProgress(trails, []))).toEqual([]));
  it("the stamp of a saved segment names the segment", () => {
    expect(stampFor(long, [long.segments[4]], "2026-01-01").part).toBe("מקטע 5");
    expect(stampFor(long, long.segments, "2026-01-01").part).toBeNull();
    expect(stampFor(day, day.segments, "2026-01-01").part).toBeNull();
  });
  it("every route has a line to draw and a name that fits", () => {
    for (const t of trails) {
      expect(fitLine(t.shape?.length ? t.shape : t.lines.length ? t.lines : t.segments.flatMap((s) => s.lines), 62, 40), t.nameHe).toMatch(/^M/);
      expect(twoLines(t.nameHe).every((x) => x && !/^[-–]|[-–]$/.test(x)), t.nameHe).toBe(true);
    }
  });
});
