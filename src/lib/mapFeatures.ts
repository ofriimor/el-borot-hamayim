import { inkOf, markingInk, paint } from "./marks";
import type { Line, Trail } from "./types";

/** Two map states only. Partial progress on long trails lives on the trail page, not on the map. */
export type Status = "done" | "todo";

export const STATUS_COLOUR: Record<Status, string> = {
  todo: "#D34C5B", // Pack red — still to walk
  done: "#7E906A", // Mat green — walked
};
export const SELECTED_COLOUR = "#253C40"; // Outline navy

export function trailStatus(t: Trail, completed: Set<string>): Status {
  return t.segments.length > 0 && t.segments.every((s) => completed.has(s.id)) ? "done" : "todo";
}

const NONE = { type: "FeatureCollection" as const, features: [] as GeoJSON.Feature[] };

/**
 * The lines of the given routes. A day route is painted in its real marking colours, changing where the marks
 * change on the ground; a trail with segments is dark, and green where it was already walked.
 */
export function lineFeatures(trails: Trail[], completed: Set<string>, onlyMine: boolean) {
  const features: GeoJSON.Feature[] = [];
  const add = (t: Trail, segId: string, c: string, lines: Line[]) => features.push({ type: "Feature", properties: { trailId: t.id, segId, c }, geometry: { type: "MultiLineString", coordinates: lines } });
  for (const t of trails) {
    if (onlyMine && !t.segments.some((s) => completed.has(s.id))) continue;
    if (t.segments.length > 1) {
      for (const s of t.segments) {
        const done = completed.has(s.id);
        if (!s.lines.length || (onlyMine && !done)) continue;
        add(t, s.id, done ? STATUS_COLOUR.done : SELECTED_COLOUR, s.lines);
      }
      continue;
    }
    const lines = t.lines.length ? t.lines : t.shape ?? [];
    if (!lines.length) continue;
    const parts = t.lines.length ? paint(t.lines, t.flow) : null;
    if (parts) for (const p of parts) add(t, "", inkOf(p.m), [p.line]);
    else add(t, "", markingInk(t.marking) ?? SELECTED_COLOUR, lines);
  }
  return features.length ? { ...NONE, features } : NONE;
}

/** One point where each route starts. A trail with segments also has a point where each segment starts. */
export function pointFeatures(trails: Trail[], completed: Set<string>, onlyMine: boolean) {
  const features: GeoJSON.Feature[] = [];
  const add = (t: Trail, segId: string, done: boolean, p?: [number, number] | null) => {
    if (p && (done || !onlyMine)) features.push({ type: "Feature", properties: { trailId: t.id, segId, status: done ? "done" : "todo", major: t.kind === "local" ? 0 : 1 }, geometry: { type: "Point", coordinates: p } });
  };
  for (const t of trails) {
    if (t.segments.length > 1 && t.segments.every((s) => s.lines.length)) for (const s of t.segments) add(t, s.id, completed.has(s.id), s.lines[0][0]);
    else add(t, "", trailStatus(t, completed) === "done", t.start ?? t.center);
  }
  return { ...NONE, features };
}

/** MapLibre v6 renders with WebGL2 only. */
export function hasWebGL2(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return !!c.getContext("webgl2");
  } catch {
    return false;
  }
}
