import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { gradeEffort, hasGrade, levelOf, segmentGrade, trailGrade } from "@/lib/difficulty";
import { mergeJournals } from "@/lib/sync";
import { israeliMobile, showPhone } from "@/lib/phone";
import type { Activity, Heights, Segment, Trail } from "@/lib/types";
import { cutLine, project, splitAtBoundaries } from "../scripts/lib/split.mjs";

describe("difficulty", () => {
  it("grades by distance and climb", () => {
    expect(gradeEffort(5, 100)).toBe("easy");
    expect(gradeEffort(10, 200)).toBe("moderate");
    expect(gradeEffort(14, 600)).toBe("difficult");
    expect(gradeEffort(20, 900)).toBe("very-difficult");
  });
  it("a short steep route is not easy", () => expect(gradeEffort(3, 260)).toBe("moderate"));
  it("a flat multi-day route is graded by a day of walking", () => expect(gradeEffort(100, 300, true)).toBe("moderate"));
  it("gives no grade without data", () => {
    expect(gradeEffort(null, 100)).toBeNull();
    expect(gradeEffort(5, null)).toBeNull();
  });

  const seg = (n: number, km: number, gain: number) => ({ id: `s${n}`, n, computedKm: km, hgt: { p: [0, 1], gain, loss: 0 } as Heights }) as unknown as Segment;
  const trail = { official: {}, computedKm: 25, segments: [seg(1, 5, 50), seg(2, 20, 900)] } as unknown as Trail;
  it("a long trail spans its segments' grades and the filter finds each", () => {
    const g = trailGrade(trail)!;
    expect([levelOf(g.from), levelOf(g.to)]).toEqual([1, 4]);
    expect(hasGrade(trail, "easy")).toBe(true);
    expect(hasGrade(trail, "difficult")).toBe(false);
  });
  it("a published grade wins", () => {
    const t = { ...trail, official: { difficulty: "moderate" } } as Trail;
    expect(trailGrade(t)).toEqual({ from: "moderate", to: "moderate", estimate: false });
    expect(segmentGrade({ ...trail.segments[1], difficulty: "easy" } as Segment, t)?.to).toBe("easy");
  });
});

describe("splitting a trail at segment boundaries", () => {
  const line = [[35, 32], [35.1, 32], [35.2, 32]];
  const trail = (lines: number[][][]) => ({ lines, segments: [{ n: 1, lines: [] }, { n: 2, lines: [] }] });
  it("cuts the line and keeps its full length", () => {
    const pieces = cutLine(line, [project(line, [35.15, 32]).along]);
    expect(pieces).toHaveLength(2);
    expect(pieces[0].at(-1)).toEqual(pieces[1][0]);
  });
  it("splits when the boundary sits on the line", () => {
    const t = trail([line]);
    splitAtBoundaries(t, { points: [{ after: 1, label: "b", lonLat: [35.05, 32.001] }] });
    expect(t.segments.every((s) => s.lines.length === 1)).toBe(true);
  });
  it("refuses a boundary far from the line, or a broken line", () => {
    const far = trail([line]);
    expect(splitAtBoundaries(far, { points: [{ after: 1, label: "b", lonLat: [35.05, 32.1] }] })).toContain("not split");
    expect(far.segments[0].lines).toHaveLength(0);
    expect(splitAtBoundaries(trail([line, line]), { points: [{ after: 1, label: "b", lonLat: [35.05, 32] }] })).toContain("not split");
  });
});

describe("journal backup merge", () => {
  const a = (id: string, updatedAt: number, x: Partial<Activity> = {}) => ({ id, createdAt: 1, updatedAt, date: "2026-01-01", segmentIds: [], track: null, ...x }) as unknown as Activity;
  it("keeps hikes from both sides and the newest edit", () => {
    const m = mergeJournals({ activities: [a("1", 5, { notes: "new" }), a("2", 1)], deleted: {} }, { activities: [a("1", 3, { notes: "old" }), a("3", 1)], deleted: {} });
    expect(m.activities.map((x) => x.id).sort()).toEqual(["1", "2", "3"]);
    expect(m.activities.find((x) => x.id === "1")?.notes).toBe("new");
  });
  it("a deleted hike does not come back from the backup", () => {
    expect(mergeJournals({ activities: [], deleted: { "1": 10 } }, { activities: [a("1", 5)], deleted: {} }).activities).toHaveLength(0);
  });
  it("an edit made after a deletion survives", () => {
    expect(mergeJournals({ activities: [], deleted: { "1": 10 } }, { activities: [a("1", 12)], deleted: {} }).activities).toHaveLength(1);
  });
  it("keeps the GPS track that only the device has", () => {
    const track = [{ lat: 1, lon: 1 }] as unknown as Activity["track"];
    expect(mergeJournals({ activities: [a("1", 3, { track })], deleted: {} }, { activities: [a("1", 5)], deleted: {} }).activities[0].track).toEqual(track);
  });
  it("merging is stable", () => {
    const x = { activities: [a("1", 3), a("2", 4)], deleted: { "9": 1 } };
    expect(mergeJournals(x, x)).toEqual(x);
  });
});

describe("trail data", () => {
  const file = "public/data/trails.json";
  let trails: Trail[] = [];
  try {
    trails = JSON.parse(readFileSync(file, "utf8")).trails;
  } catch {
    /* generated at build time; absent on a clean CI checkout */
  }
  it.skipIf(!trails.length)("every height profile is plausible for Israel", () => {
    for (const t of trails) {
      for (const h of [t.hgt, ...t.segments.map((s) => s.hgt)]) {
        if (!h) continue;
        expect(Math.min(...h.p)).toBeGreaterThan(-460);
        expect(Math.max(...h.p)).toBeLessThan(2300);
        expect(h.gain).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe("walking time", () => {
  it("never shows sixty minutes", async () => {
    const { durationText } = await import("@/lib/trailFacts");
    for (let km = 0.5; km <= 30; km += 0.1) {
      const t = { official: {}, computedKm: km, gainEstimate: 246, segments: [], lines: [] } as unknown as Trail;
      expect(durationText(t) ?? "").not.toMatch(/:60|60 דק/);
    }
  });
});

describe("phone numbers", () => {
  it("reads every common spelling of an Israeli mobile", () => {
    for (const s of ["0501234567", "050-123-4567", "+972 50 123 4567", "972501234567", "00972501234567", "+9720501234567"]) expect(israeliMobile(s)).toBe("+972501234567");
    expect(showPhone("972501234567")).toBe("050-123-4567");
  });
  it("refuses anything else, so no paid text goes abroad", () => {
    for (const s of ["", "031234567", "+14155552671", "05012345", "05012345678"]) expect(israeliMobile(s)).toBeNull();
  });
});
