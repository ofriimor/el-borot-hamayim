import { describe, expect, it } from "vitest";
import { durationFrom, durationParts, durationStat, formatDuration } from "../src/lib/geo";
import { cleanActivity } from "../src/lib/store";

describe("how long a hike took", () => {
  it("1,400 hours is a valid time and is kept when saved", () => {
    const min = durationFrom({ d: "", h: "1400", m: "" })!;
    expect(min).toBe(84000);
    expect(durationParts(min)).toEqual({ d: "58", h: "8", m: "" });
    const saved = { id: "a", createdAt: 1, updatedAt: 1, date: "2026-05-01", title: null, segmentIds: ["s"], distanceKm: null, notes: "", rating: null, companions: "", photoIds: [], source: "manual", track: null };
    expect(cleanActivity({ ...saved, durationMin: min })!.durationMin).toBe(min);
    expect(cleanActivity({ ...saved, durationMin: 200 * 1440 })!.durationMin).toBe(200 * 1440);
  });
  it("what was filled in comes back the same", () => {
    for (const p of [{ d: "60", h: "", m: "" }, { d: "2", h: "5", m: "30" }, { d: "", h: "7", m: "" }, { d: "", h: "", m: "45" }]) expect(durationParts(durationFrom(p))).toEqual(p);
    expect(durationFrom({ d: "", h: "", m: "" })).toBeNull();
  });
  it("names only the parts that exist", () => {
    expect(durationStat(60 * 1440)).toEqual({ value: "60", unit: "ימים", rest: null });
    expect(durationStat(84000)).toEqual({ value: "58", unit: "ימים", rest: "8 שעות" });
    expect(durationStat(1440 + 61)).toEqual({ value: "1", unit: "יום", rest: "שעה דקה" });
    expect(durationStat(300)).toEqual({ value: "5", unit: "שעות", rest: null });
    expect(durationStat(330)).toEqual({ value: "5:30", unit: "שעות", rest: null });
    expect(durationStat(45)).toEqual({ value: "45", unit: "דקות", rest: null });
    expect(formatDuration(84000)).toBe("58 ימים 8 שעות");
    expect(formatDuration(300)).toBe("5 ש׳");
  });
});
