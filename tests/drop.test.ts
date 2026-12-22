import { describe, expect, it } from "vitest";
import { during, flow, squash } from "../src/lib/drop";

const still = (l: number, r: number) => ({ l, r, vl: 0, vr: 0 });

describe("the drop of the tab bar", () => {
  it("arrives exactly, in about half a second", () => {
    for (const [a, b] of [[0, 90], [270, 0], [90, 180]]) {
      const f = flow(still(a, a + 88), { l: b, r: b + 88 });
      expect(f.frames.at(-1)).toMatchObject({ l: b, r: b + 88 });
      expect(f.ms).toBeGreaterThan(250);
      expect(f.ms).toBeLessThan(800);
    }
  });
  it("is drawn out on the way and never turns inside out", () => {
    const w = flow(still(0, 88), { l: 180, r: 268 }).frames.map((e) => e.r - e.l);
    expect(Math.max(...w)).toBeGreaterThan(110);
    expect(Math.min(...w)).toBeGreaterThan(60);
  });
  it("turns back in mid-flight without a jump", () => {
    const f = flow(still(0, 88), { l: 180, r: 268 });
    const mid = during(f, 90);
    const g = flow(mid, { l: 0, r: 88 });
    expect(g.frames[0]).toEqual(mid);
    expect(Math.abs(g.frames[1].r - mid.r)).toBeLessThan(25);
  });
  it("keeps its volume", () => {
    expect(squash(88, 88)).toBe(1);
    expect(squash(160, 88)).toBeLessThan(0.9);
  });
});
