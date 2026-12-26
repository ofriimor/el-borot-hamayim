import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { REGION_LABEL } from "../src/lib/data";
import { haversineKm, lineKm } from "../src/lib/geo";
import type { Line, LocalRoute, Trail } from "../src/lib/types";

const read = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const { trails, local } = read("data/compiled/trails.json") as { trails: Trail[]; local: LocalRoute[] };
const geo = read("data/compiled/geo.json") as Record<string, { lines: Line[]; km: number }>;
const closed: [number, number][][] = read("data/compiled/areas.json");

const inside = ([x, y]: [number, number], ring: [number, number][]) => {
  let on = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i],
      [bx, by] = ring[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on;
  }
  return on;
};

describe("published trail data", () => {
  it("ids and names are unique", () => {
    expect(new Set(local.map((l) => String(l.id))).size).toBe(local.length);
    const names = [...trails.map((t) => t.nameHe), ...local.map((l) => l.n)];
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });
  it("the stated length is the length of the line", () => {
    const off = local.filter((l) => Math.abs(geo[l.id].lines.reduce((a, x) => a + lineKm(x), 0) - l.km!) > Math.max(0.12, l.km! * 0.03));
    expect(off.map((l) => l.n)).toEqual([]);
  });
  it("nothing is shorter than half an hour of walking", () => {
    expect(local.filter((l) => l.km! * 15 + (l.gain ?? 0) / 10 < 29.5).map((l) => l.n)).toEqual([]);
  });
  it("starts where the line starts, and a circular route comes back", () => {
    for (const l of local) {
      const ls = geo[l.id].lines;
      expect(Math.min(...ls.flat().map((p) => haversineKm(p, l.c))), l.n).toBeLessThan(0.05);
      if (l.rt && ls.length === 1) expect(haversineKm(ls[0][0], ls[0].at(-1)!), l.n).toBeLessThan(0.7);
    }
  });
  it("the markings add up to the whole route", () => {
    for (const l of local) if (l.fl) expect(Math.abs(l.fl.reduce((a, [, km]) => a + km, 0) - l.km!), l.n).toBeLessThan(0.1);
  });
  it("every day route has its own credited photo", () => {
    expect(local.filter((l) => !l.photo?.url || !l.photo.small || !/ · \S/.test(l.photo.credit) || !l.photo.page).map((l) => l.id)).toEqual([]);
  });
  it("regions and linked routes exist", () => {
    const ids = new Set(local.map((l) => `osm-${l.id}`));
    for (const l of local) {
      expect(REGION_LABEL[l.reg!], l.n).toBeTruthy();
      for (const v of l.var ?? []) expect(ids.has(v), `${l.n} → ${v}`).toBe(true);
    }
  });
  it("no day route enters Judea and Samaria or Gaza", () => {
    const bad = local.filter((l) => {
      const pts = geo[l.id].lines.flat();
      return pts.filter((p) => closed.some((r) => inside(p, r))).length > pts.length * 0.02;
    });
    expect(bad.map((l) => l.n)).toEqual([]);
  });
  it("height profiles are plausible for Israel", () => {
    for (const h of [...trails.flatMap((t) => [t.hgt, ...t.segments.map((s) => s.hgt)]), ...local.map((l) => l.hgt)]) {
      if (!h) continue;
      expect(Math.min(...h.p)).toBeGreaterThan(-460);
      expect(Math.max(...h.p)).toBeLessThan(2300);
    }
  });
});

describe("the wadi a friend could not find", () => {
  it("is a circle that starts and ends in Menahemia", () => {
    const l = local.find((x) => x.id === 7127257)!;
    expect(l.rt).toBe(1);
    expect(l.km).toBeGreaterThan(7);
    expect(haversineKm(l.c, [35.55, 32.664])).toBeLessThan(0.1);
  });
});
