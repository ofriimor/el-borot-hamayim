import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { anecdotesFile, kmTo } from "../scripts/anecdotes.mjs";

type Story = { id: string; title: string; text: string; at?: [number, number][]; km?: number; regions?: string[]; within?: number[]; place?: string; wide?: boolean; lives?: string; source: string };
const read = (f: string) => JSON.parse(fs.readFileSync(f, "utf8"));
const all: Story[] = read("data/anecdotes.json");
const data = read("data/compiled/trails.json");
const geo = read("data/compiled/geo.json");
const file: { stories: Record<string, [string, string]>; by: Record<string, [string, string][]> } = anecdotesFile(all, data, geo) as never;

describe("anecdotes", () => {
  it("each one is short, complete, and rests on a named source", () => {
    expect(all.length).toBeGreaterThan(200);
    expect(new Set(all.map((a) => a.id)).size).toBe(all.length);
    for (const a of all) {
      expect(a.title.length, a.id).toBeGreaterThan(1);
      expect(a.title.length, a.id).toBeLessThan(34);
      expect(a.text.length, a.id).toBeGreaterThan(50);
      expect(a.text.length, a.id).toBeLessThan(260);
      expect(a.source, a.id).toMatch(/^https:\/\/\S+$/);
      expect(!!a.at !== !!a.regions, a.id).toBe(true);
      expect(`${a.title}${a.text}`, a.id).not.toMatch(/["|]|\p{Extended_Pictographic}/u);
    }
  });
  it("every day route, segment and long trail has at least one, without repeats", () => {
    const ids = [...data.local.map((l: { id: number }) => `osm-${l.id}`), ...data.trails.flatMap((t: { id: string; segments: { id: string }[] }) => [t.id, ...t.segments.map((s) => s.id)])];
    for (const id of ids) {
      expect(file.by[id]?.length, id).toBeGreaterThan(0);
      expect(new Set(file.by[id].map(([k]) => k)).size, id).toBe(file.by[id].length);
      for (const [k] of file.by[id]) expect(file.stories[k], k).toBeTruthy();
    }
  });
  it("a story about a place is only told near that place", () => {
    const of = new Map(all.map((a) => [a.id, a]));
    for (const l of data.local)
      for (const [k] of file.by[`osm-${l.id}`]) {
        const a = of.get(k)!;
        if (a.at) expect(Math.min(...a.at.map((p) => kmTo(p, geo[l.id].lines))), `${l.n} · ${a.title}`).toBeLessThanOrEqual(a.km!);
        else expect(a.regions).toContain(l.reg);
      }
  });
  it("every story says what ties it to the walk it is told on", () => {
    for (const a of all) expect(a.place || (a.lives && a.regions), a.id).toBeTruthy();
    for (const [id, told] of Object.entries(file.by)) for (const [k, tie] of told) expect(tie, `${id} · ${k}`).toMatch(/^(ליד המסלול|באזור המסלול|כ־(קילומטר|\d+ ק״מ) מהמסלול|\S+( בעבר)? באזור): [^:]{2,}$/);
  });
  it("the sand fox is told only in the Arava, where it lives", () => {
    for (const l of data.local) if (file.by[`osm-${l.id}`].some(([k]) => k === "gfox")) expect(geo[l.id].bbox[0], l.n).toBeGreaterThan(34.95);
  });
  it("measures the distance to the line, not to its corners", () => {
    expect(kmTo([35.005, 32.01], [[[35, 32], [35.01, 32]]])).toBeCloseTo(1.109, 2);
  });
});
