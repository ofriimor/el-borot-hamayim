import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildIndex, computeProgress } from "../src/lib/data";
import { haversineKm, lineKm } from "../src/lib/geo";
import { awardsFor, scoreFor } from "../src/lib/rewards";
import { labelActivity } from "../src/lib/journal";
import { regionTotals } from "../src/lib/sync";
import { segmentTrail } from "../src/lib/segmentTrail";
import { durationText } from "../src/lib/trailFacts";
import type { Activity, Line, Trail } from "../src/lib/types";

const read = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const trails: Trail[] = read("data/compiled/trails.json").trails;
const geo = read("data/compiled/geo.json") as Record<string, { lines: Line[]; km: number }>;
const closed: [number, number][][] = read("data/compiled/areas.json");
const split = trails.filter((t) => t.segments.length > 1);
const act = (segmentIds: string[], extra: Partial<Activity> = {}): Activity => ({ id: "x", createdAt: 1, updatedAt: 1, date: "2026-01-01", title: null, segmentIds, durationMin: null, distanceKm: null, notes: "", rating: null, companions: "", photoIds: [], source: "manual", track: null, ...extra });
/** Kilometres from the outline. */
const edge = (q: [number, number]) => Math.min(...closed.flatMap((r) => r.map((a, i) => {
  const b = r[(i + 1) % r.length];
  const k = Math.cos((q[1] * Math.PI) / 180);
  const [dx, dy, px, py] = [(b[0] - a[0]) * k, b[1] - a[1], (q[0] - a[0]) * k, q[1] - a[1]];
  const u = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - u * dx, py - u * dy) * 111.2;
})));
const inside = ([x, y]: [number, number], r: [number, number][]) => {
  let on = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) on = !on;
  return on;
};

describe("segments of the long trails", () => {
  it("every long trail is divided; the Israel Trail into its 56 published segments", () => {
    expect(trails.filter((t) => t.segments.length < 2).map((t) => t.computedKm! > 5)).toEqual([false]);
    expect(trails.find((t) => t.id === "israel-national-trail")!.segments).toHaveLength(56);
  });
  it("each has a length, a climb, an end-to-end name and a line of that length", () => {
    const ids = new Set<string>();
    for (const t of split)
      for (const s of t.segments) {
        expect(ids.has(s.id), s.id).toBe(false);
        ids.add(s.id);
        const g = geo[`seg-${s.id}`];
        expect(Math.abs(g.lines.reduce((a, l) => a + lineKm(l), 0) - s.computedKm!), s.nameHe).toBeLessThan(Math.max(0.12, s.computedKm! * 0.03));
        expect(s.computedKm! > 3.5 && s.computedKm! < 33, `${s.nameHe} ${s.computedKm}`).toBe(true);
        expect(s.hgt?.p.length, s.nameHe).toBeGreaterThan(10);
        expect(s.nameHe).toMatch(/^מ.+ ל.+/);
        expect(s.from && s.to && durationText(segmentTrail(t, s)), s.nameHe).toBeTruthy();
        for (const [, , km] of s.way ?? []) expect(km <= s.computedKm! + 0.1, s.nameHe).toBe(true);
      }
  });
  it("on the Israel and Golan trails each segment starts where the last one ended", () => {
    for (const id of ["israel-national-trail", "golan-trail"]) {
      const S = trails.find((t) => t.id === id)!.segments;
      for (let i = 1; i < S.length; i++) expect(haversineKm(S[i - 1].lines.at(-1)!.at(-1)!, S[i].lines[0][0]), S[i].nameHe).toBeLessThan(0.1);
    }
  });
  // The official Israel Trail runs right along the line near Latrun and Meitar; the areas here are drawn to about that precision.
  it("none enters Judea and Samaria or Gaza", () => {
    const bad = split.flatMap((t) => t.segments).filter((s) => {
      return geo[`seg-${s.id}`].lines.flat().some((q) => closed.some((r) => inside(q, r)) && edge(q) > 0.2);
    });
    expect(bad.map((s) => s.nameHe)).toEqual([]);
  });
  it("every segment has its own credited photo", () => {
    const all = split.flatMap((t) => t.segments);
    expect(all.filter((s) => !s.photo?.url || !s.photo.small || !/ · \S/.test(s.photo.credit) || !s.photo.page).map((s) => s.id)).toEqual([]);
  });
  it("a segment that goes past the Green Line says so", () => {
    const past = split.flatMap((t) => t.segments).filter((s) => geo[`seg-${s.id}`].lines.flat().filter((q) => closed.some((r) => inside(q, r)) && edge(q) > 0.05).length > 0);
    expect(past.length).toBeGreaterThan(0);
    expect(past.filter((s) => !s.border).map((s) => s.nameHe)).toEqual([]);
    expect(segmentTrail(split[0], split[0].segments[21]).border?.title).toContain("יהודה ושומרון");
  });
  it("a whole trail logged before the division stays whole, with the points it earned", () => {
    const t = trails.find((x) => x.id === "israel-national-trail")!;
    const old = { ...scoreFor(t.segments[0], t), total: 9000, version: 3 };
    const a = act([t.wholeId!], { awards: [{ segmentId: t.wholeId!, breakdown: old }] });
    const p = computeProgress(trails, [a]);
    expect(p.byTrail.get(t.id)!.done).toBe(56);
    expect(p.totalPoints).toBe(9000);
    expect(labelActivity(a, buildIndex(trails), trails).sub).toBeNull();
    // walking one of them again earns nothing more
    expect(computeProgress(trails, [a, act([t.segments[4].id], { id: "y", createdAt: 2, date: "2026-02-01" })]).totalPoints).toBe(9000);
    expect(awardsFor([t.segments[4].id], p.completedSegments, buildIndex(trails))).toEqual([]);
  });
  it("one segment counts as one segment", () => {
    const t = trails.find((x) => x.id === "yam-le-yam")!;
    const p = computeProgress(trails, [act([t.segments[0].id])]);
    expect(p.byTrail.get(t.id)).toMatchObject({ done: 1, total: 4 });
    expect(p.completedTrails).toEqual([]);
  });
  it("walking the Israel Trail lights up every region it crosses, however it was recorded", () => {
    const t = trails.find((x) => x.id === "israel-national-trail")!;
    const want = [...new Set(t.segments.map((s) => s.region!))].sort();
    for (const ids of [t.segments.map((s) => s.id), [t.wholeId!]]) {
      const p = computeProgress(trails, [act(ids)]);
      const regions = regionTotals(trails, p);
      expect(regions.map((x) => x.r).sort()).toEqual(want);
      expect([...p.regionsVisited].sort()).toEqual(want);
      expect(regions.reduce((n, x) => n + x.km, 0)).toBeCloseTo(p.completedKm, 1);
      expect(p.completedSegments.size).toBeGreaterThanOrEqual(t.segments.length);
    }
    const one = computeProgress(trails, [act([t.segments[0].id])]);
    expect(regionTotals(trails, one)).toMatchObject([{ r: t.segments[0].region, routes: 1 }]);
  });
});
