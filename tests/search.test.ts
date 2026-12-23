import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { localToTrail } from "../src/lib/data";
import { applyFilters, EMPTY_FILTERS, loved } from "../src/lib/filters";
import { edits, otherKeyboard, search, sound } from "../src/lib/search";
import type { LocalRoute, Trail } from "../src/lib/types";

const data = JSON.parse(fs.readFileSync("data/compiled/trails.json", "utf8"));
const trails: Trail[] = [...data.trails, ...(data.local as LocalRoute[]).map(localToTrail)];
const names = (q: string, n = 3) => search(trails, q).slice(0, n).map((t) => t.nameHe);

describe("search", () => {
  it.each([
    ["נחל קרקש", "קרקש"],
    ["קרקס", "קרקש"],
    ["נחל קרכש", "קרקש"],
    ["עין עבדת", "עין עבדת"],
    ["עין אבדת", "עין עבדת"],
    ["עיו עבדת", "עין עבדת"],
    ["עיןעבדת", "עין עבדת"],
    ["נחל חדב", "נחל חדב"],
    ["חדאב", "נחל חדב"],
    ["נחל כדב", "נחל חדב"],
    ["ארבל", "ארבל"],
    ["הארבל", "ארבל"],
    ["ארבאל", "ארבל"],
    ["שביל ישאל", "שביל ישראל"],
    ["שביל ישראל", "שביל ישראל"],
    ["נחל תנינם", "תנינים"],
    ["יהודייה", "יהודיה"],
    ["משושים", "המשושים"],
    ["בריכת המשושם", "המשושים"],
    ["מכטש", "מכתש"],
    ["סטאף", "סטף"],
    ["חוורים", "חווארים"],
    ["ים לים", "ים אל ים"],
    ["זוויטן", "זוויתן"],
    ["תבר", "תבור"],
    ["נחל אמוד", "עמוד"],
    ["bjk erea", "קרקש"],
  ])("%s", (q, want) => {
    const got = names(q);
    expect(got.some((n) => n.includes(want)) || search(trails, q).slice(0, 3).some((t) => t.alt?.some((a) => a.includes(want))), `${q}: ${got}`).toBe(true);
  });
  it("every route is first or nearly first when its own name is typed", () => {
    for (const t of trails) expect(search(trails, t.nameHe).slice(0, 2), t.nameHe).toContain(t);
  });
  it("a typo anywhere in a longer name still finds the route", () => {
    const missed: string[] = [];
    let n = 0;
    for (const t of trails) {
      const words = t.nameHe.replace(/,.*/, "").split(" ");
      const i = words.reduce((b, w, k) => (w.length > words[b].length ? k : b), 0);
      if (words[i].length < 5 || !/^[א-ת]+$/.test(words[i])) continue;
      n++;
      const w = words[i];
      const typo = w.slice(0, 2) + w[3] + w[2] + w.slice(4);
      const q = words.map((x, k) => (k === i ? typo : x)).join(" ");
      if (!search(trails, q).slice(0, 5).includes(t)) missed.push(`${q} → ${t.nameHe}`);
    }
    expect(n).toBeGreaterThan(150);
    expect(missed.length / n, missed.join("\n")).toBeLessThan(0.05);
  });
  it("an exact match is not buried under guesses, and nonsense finds nothing", () => {
    for (const t of search(trails, "ארבל")) expect(JSON.stringify([t.nameHe, t.alt, t.official.start, t.segments.map((s) => s.nameHe)])).toContain("ארבל");
    expect(search(trails, "זזזזזזזז")).toEqual([]);
    expect(search(trails, "  ")).toBe(trails);
    expect(search(trails, "ים המלח").length).toBeGreaterThan(5);
  });
  it("keeps the order of the match through the other filters", () => {
    const got = applyFilters(trails, { ...EMPTY_FILTERS, q: "נחל", region: "negev" }, { byTrail: new Map() } as never);
    expect(got.length).toBeGreaterThan(10);
    expect(got.every((t) => t.region === "negev")).toBe(true);
  });
  it("the pieces", () => {
    expect(edits("ארבל", "אברל", 2)).toBe(1);
    expect(edits("נחל", "נחלים", 1, true)).toBe(0);
    expect(edits("אבג", "דהו", 1)).toBe(2);
    expect(sound("קרקש")).toBe(sound("כרכס"));
    expect(otherKeyboard("bjk")).toBe("נחל");
  });
});

describe("loved", () => {
  it("lists hearted routes, the latest first, and a long trail for a heart on its part", () => {
    const long = trails.find((t) => t.segments.length > 3)!;
    const [a, b] = trails.filter((t) => t.kind === "local");
    expect(loved(trails, new Set([a.id, long.segments[2].id, b.id])).map((t) => t.id)).toEqual([b.id, long.id, a.id]);
    expect(loved(trails, new Set())).toEqual([]);
  });
});
