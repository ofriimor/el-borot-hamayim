import { describe, expect, it } from "vitest";
import { buildIndex, computeProgress } from "../src/lib/data";
import { decodeSummary, encodeSummary } from "../src/lib/shareCard";
import { authErrorText } from "../src/lib/social";
import { cleanActivity, migrate, validDate } from "../src/lib/store";
import { mergeJournals } from "../src/lib/sync";
import type { Activity } from "../src/lib/types";

const hike = (x: object) => ({ id: "a", date: "2026-11-02", segmentIds: ["s1"], ...x });
const pack = (o: unknown) => encodeSummary(o as Parameters<typeof encodeSummary>[0]);

describe("a journal from storage, a backup or a file never breaks a screen", () => {
  it("fills what is missing", () => {
    const a = cleanActivity(hike({}))!;
    expect(a.photoIds).toEqual([]);
    expect(a.notes).toBe("");
    expect(a.updatedAt).toBe(0);
  });
  it("drops days that don't exist and hikes without an id", () => {
    for (const d of ["2026-02-31", "2026-13-01", "", null, 5]) expect(validDate(d)).toBe(false);
    expect(validDate("2024-02-29")).toBe(true);
    expect(migrate({ activities: [hike({ date: "2026-02-31" }), hike({ id: 7 }), null, 5, hike({})] }).activities).toHaveLength(1);
  });
  it("replaces fields of the wrong kind", () => {
    const a = cleanActivity(hike({ photoIds: "x", notes: {}, rating: 99, durationMin: "5", track: [[1, "a"]], awards: [{ segmentId: "s1" }], segmentIds: ["s1", 4, "s1"] }))!;
    expect(a).toMatchObject({ photoIds: [], notes: "", rating: null, durationMin: null, track: null, awards: [], segmentIds: ["s1"] });
  });
  it("survives a state that is not an object at all", () => {
    for (const x of [null, 5, "x", [], { activities: {}, deleted: [1] }]) expect(migrate(x)).toMatchObject({ activities: [], deleted: {} });
  });
});

describe("a route that is no longer offered", () => {
  const old = (id: string, date: string) => cleanActivity({ id, date, createdAt: 1, segmentIds: ["gone-1"], awards: [{ segmentId: "gone-1", breakdown: { total: 40, version: 3 } }] }) as Activity;
  it("keeps the backpacks earned on it, once", () => {
    expect(computeProgress([], [old("a", "2026-01-01"), old("b", "2026-02-01")]).totalPoints).toBe(40);
    expect(buildIndex([]).size).toBe(0);
  });
});

describe("a shared link is typed by anyone", () => {
  it("keeps only fields of the right kind", () => {
    expect(decodeSummary(pack({ n: "x", d: "2026-11-02", km: "1", min: -4, p: 1e9, r: "boom" }))).toEqual({ n: "x", d: "2026-11-02" });
    expect(decodeSummary(pack({ n: "x", d: "2026-11-02", r: [[[35, 32], [35.1, 32.1], ["a", 1]], 5, [[1, 2]]] }))?.r).toEqual([[[35, 32], [35.1, 32.1]]]);
    expect(decodeSummary(pack({ n: "x", d: "not a day" }))).toBeNull();
  });
});

describe("merging two copies of the journal", () => {
  it("keeps both sides and honours a deletion", () => {
    const a = cleanActivity(hike({ id: "a", updatedAt: 5 }))!, b = cleanActivity(hike({ id: "b", updatedAt: 5 }))!;
    expect(mergeJournals({ activities: [a], deleted: {} }, { activities: [b], deleted: {} }).activities).toHaveLength(2);
    expect(mergeJournals({ activities: [a], deleted: {} }, { activities: [], deleted: { a: 9 } }).activities).toHaveLength(0);
  });
});

describe("sign-in errors", () => {
  it("says what happened", () => {
    expect(authErrorText(new Error("Invalid login credentials"))).toContain("לא נכונים");
    expect(authErrorText(new TypeError("Failed to fetch"))).toContain("אין חיבור");
    expect(authErrorText(new Error("Passkey verification failed"))).toContain("בלי סיסמה");
    expect(authErrorText(new Error("Token has expired or is invalid"))).toContain("הקוד");
  });
});
