import type { Geo } from "./geometry";
import type { Segment, Trail } from "./types";

export const segmentGeoId = (s: Segment) => `seg-${s.id}`;
/** Its address under /trails and /walk. */
export const segmentPath = (t: Trail, s: Segment) => `${t.id}/${s.n}`;

/** One segment of a long trail, seen as a route of its own, so every screen that shows a day route can show it. */
export function segmentTrail(t: Trail, s: Segment, geo?: Geo | null): Trail {
  const lines = geo?.lines ?? s.lines;
  const last = s.lines.at(-1);
  return {
    ...t,
    id: segmentPath(t, s),
    nameHe: s.nameHe,
    kind: "local",
    region: s.region ?? t.region,
    official: { distanceKm: null, circular: false, difficulty: s.difficulty, seasons: t.official.seasons, start: s.from ?? null, end: s.to ?? null },
    computedKm: s.computedKm,
    bbox: s.bbox,
    lines,
    shape: null,
    segments: [s],
    wholeId: undefined,
    start: s.lines[0]?.[0] ?? null,
    startKind: "start",
    end: last?.at(-1) ?? null,
    center: null,
    photo: s.photo ?? null,
    lazy: false,
    multiDay: false,
    gainEstimate: s.hgt?.gain ?? null,
    hgt: s.hgt ?? null,
    // The Israel Trail's own note is about the south; its desert segments carry theirs.
    safety: [s.safety, t.region === "national" ? null : t.safety].filter(Boolean).join(" ") || null,
    description: null,
    partial: null,
    flow: null,
    variants: [],
    aliases: [],
    part: { of: t.id, n: s.n, total: t.segments.length },
    border: s.border,
    way: s.way,
    taps: s.taps,
  };
}
