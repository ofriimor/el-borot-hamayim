import { describe, expect, it } from "vitest";
import { climbLeft, clock, latestStart, locate, minutesLeft, nowAt, pointAt, routeOf, say, sunset, windName, bearing } from "../src/lib/walk";
import { paint } from "../src/lib/marks";
import type { Trail } from "../src/lib/types";

const line: [number, number][] = [[35, 32], [35.01, 32], [35.02, 32], [35.03, 32]];
const trail = (over: Partial<Trail> = {}) => ({ lines: [line], flow: [["red", 1], ["black", 1.83]], hgt: { gain: 100, loss: 0, min: 0, max: 100, p: [0, 50, 100] }, marking: null, ...over }) as unknown as Trail;

describe("walking by colour", () => {
  const r = routeOf(trail(), false, 60)!;
  it("paints the line where the marking changes, with no gap", () => {
    const p = paint([line], [["red", 1], ["black", 1.83]])!;
    expect(p.map((x) => x.m)).toEqual(["red", "black"]);
    expect(p[0].line.at(-1)).toEqual(p[1].line[0]);
    expect(p[1].line.at(-1)).toEqual(line.at(-1));
    expect(p[0].to).toBeCloseTo(1, 1);
  });
  it("knows the mark, the next one and the distance to it", () => {
    const a = nowAt(r, 0.4);
    expect([a.step.m, a.next?.m]).toEqual(["red", "black"]);
    expect(a.toNext).toBeCloseTo(0.6, 1);
    const b = nowAt(r, 2.5);
    expect([b.step.m, b.next]).toEqual(["black", null]);
    const back = nowAt(r, 2.5, -1);
    expect([back.step.m, back.next?.m]).toEqual(["black", "red"]);
    expect(back.toNext).toBeCloseTo(1.5, 1);
  });
  it("finds you on the line and says how far you are from it", () => {
    const p = pointAt(r, 1.5);
    expect(locate(r, p, null).d).toBeCloseTo(1.5, 2);
    expect(locate(r, [p[0], p[1] + 0.001], 1.4).off).toBeCloseTo(0.11, 2);
  });
  it("on a there-and-back route the last position decides which way you are on", () => {
    const back = routeOf(trail({ lines: [[...line, ...[...line].reverse().slice(1)]], flow: null }), false, 60)!;
    const p = pointAt(back, 1);
    expect(locate(back, p, 0.9).d).toBeCloseTo(1, 1);
    expect(locate(back, p, back.km - 1.2).d).toBeCloseTo(back.km - 1, 1);
  });
  it("climb and time shrink to zero", () => {
    expect(climbLeft(r, 0)).toBe(100);
    expect(climbLeft(r, r.km / 2)).toBe(50);
    expect(climbLeft(r, r.km)).toBe(0);
    expect(minutesLeft(r, r.km)).toBe(0);
    expect(minutesLeft(r, 0)).toBeCloseTo(60, 0);
  });
});

describe("daylight", () => {
  // Published sunset times for Jerusalem (31.78, 35.22).
  it.each([
    [new Date(2026, 5, 21, 12), "19:47"],
    [new Date(2026, 11, 21, 12), "16:39"],
    [new Date(2026, 2, 20, 12), "17:51"],
  ])("sunset is right to a few minutes: %s", (d, t) => {
    const min = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
    expect(Math.abs(min(clock(sunset(d, [35.22, 31.78]))) - min(t))).toBeLessThanOrEqual(4);
  });
  it("latest start leaves room before dark", () => {
    const d = new Date(2026, 11, 21, 12);
    const gapMin = (sunset(d, [35.22, 31.78]).getTime() - latestStart(d, [35.22, 31.78], 180).getTime()) / 6e4;
    expect(gapMin).toBeGreaterThanOrEqual(270);
    expect(gapMin).toBeLessThan(275);
  });
});

it("speaks in distances a walker can feel", () => {
  expect(say(1.24)).toEqual({ n: "1.2", u: "ק״מ" });
  expect(say(0.34)).toEqual({ n: "350", u: "מ׳" });
  expect(say(0.03)).toEqual({ n: "30", u: "מ׳" });
  expect(windName(bearing([35, 32], [35.1, 32]))).toBe("מזרח");
});
