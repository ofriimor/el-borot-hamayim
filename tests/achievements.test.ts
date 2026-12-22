import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { allStages, friendMedals, openStages, STAGE, STAGE_COUNT } from "../src/lib/achievements";
import { computeProgress, localToTrail } from "../src/lib/data";
import type { Activity, Trail } from "../src/lib/types";

const raw = JSON.parse(fs.readFileSync("data/compiled/trails.json", "utf8"));
const trails: Trail[] = [...raw.trails, ...raw.local.map(localToTrail)];
const every = trails.flatMap((t) => t.segments.map((s) => s.id));
const hike = (ids: string[], i = 0) => ({ id: `a${i}`, date: "2026-01-01", segmentIds: ids, createdAt: i, updatedAt: i }) as Activity;
const at = (ids: string[]) => openStages(trails, computeProgress(trails, [hike(ids)]));

describe("achievement stages", () => {
  it("holds six in each stage, each target harder than the one before in its place", () => {
    const all = allStages(trails, computeProgress(trails, []));
    expect(new Set(all.flat().map((a) => a.id)).size).toBe(STAGE * STAGE_COUNT);
    all.forEach((six, i) => {
      expect(six.map((a) => a.slot)).toEqual([0, 1, 2, 3, 4, 5]);
      if (i) six.forEach((a, k) => a.unit === all[i - 1][k].unit && expect(a.target).toBeGreaterThan(all[i - 1][k].target));
    });
  });
  it("starts with six, and opens the next only when all six are earned", () => {
    expect(at([])).toHaveLength(1);
    const ids: string[] = [];
    let open = 1;
    for (const s of every) {
      ids.push(s);
      const now = at(ids);
      now.slice(0, -1).forEach((six) => expect(six.every((a) => a.earned)).toBe(true));
      if (now.length < STAGE_COUNT) expect(now.at(-1)!.some((a) => !a.earned)).toBe(true);
      expect(now.length).toBeGreaterThanOrEqual(open);
      open = now.length;
    }
    expect(open).toBe(STAGE_COUNT);
  }, 60_000);
  it("can be finished with room to spare", () => {
    const p = computeProgress(trails, [hike(every)]);
    const top = allStages(trails, p).at(-1)!;
    expect(top.every((a) => a.earned)).toBe(true);
    expect(p.completedKm).toBeGreaterThan(1500 * 1.25);
    expect(p.totalPoints).toBeGreaterThan(18000 * 1.25);
  });
  it("shows a friend's latest six only", () => {
    expect(friendMedals([])).toEqual([]);
    expect(friendMedals(["first", "km50"]).map((a) => a.id)).toEqual(["first", "km50"]);
    expect(friendMedals(["first", "km50", "walks15"]).map((a) => a.id)).toEqual(["walks15"]);
  });
});
