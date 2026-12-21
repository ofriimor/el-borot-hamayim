import type { Trail } from "./types";

/** Two map states only. Partial progress on long trails lives on the trail page, not on the map. */
export type Status = "done" | "todo";

export const STATUS_COLOUR: Record<Status, string> = {
  todo: "#DA525D", // Eugenia Red
  done: "#5E7A4A", // Galilee Green, one step deeper so it reads on light terrain
};
export const SELECTED_COLOUR = "#293E43"; // Deep Water

export function trailStatus(t: Trail, completed: Set<string>): Status {
  return t.segments.length > 0 && t.segments.every((s) => completed.has(s.id)) ? "done" : "todo";
}

/** Line features: per-segment when every segment has geometry, else the whole trail, else its light outline. */
export function lineFeatures(trails: Trail[], completed: Set<string>, onlyMine: boolean) {
  const features: GeoJSON.Feature[] = [];
  for (const t of trails) {
    const status = trailStatus(t, completed);
    if (onlyMine && status === "todo") continue;
    const segsWithGeo = t.segments.filter((s) => s.lines.length);
    if (segsWithGeo.length && segsWithGeo.length === t.segments.length && t.segments.length > 1) {
      for (const s of segsWithGeo) {
        const done = completed.has(s.id);
        if (onlyMine && !done) continue;
        features.push({ type: "Feature", properties: { trailId: t.id, segId: s.id, status: done ? "done" : "todo", outline: 0 }, geometry: { type: "MultiLineString", coordinates: s.lines } });
      }
    } else if (t.lines.length) {
      features.push({ type: "Feature", properties: { trailId: t.id, segId: "", status, outline: 0 }, geometry: { type: "MultiLineString", coordinates: t.lines } });
    } else if (t.shape?.length) {
      features.push({ type: "Feature", properties: { trailId: t.id, segId: "", status, outline: 1 }, geometry: { type: "MultiLineString", coordinates: t.shape } });
    }
  }
  return { type: "FeatureCollection" as const, features };
}

export function pointFeatures(trails: Trail[], completed: Set<string>, onlyMine: boolean) {
  const features: GeoJSON.Feature[] = [];
  for (const t of trails) {
    const p = t.start ?? t.center;
    if (!p) continue;
    const status = trailStatus(t, completed);
    if (onlyMine && status === "todo") continue;
    features.push({ type: "Feature", properties: { trailId: t.id, status, major: t.kind === "local" ? 0 : 1 }, geometry: { type: "Point", coordinates: p } });
  }
  return { type: "FeatureCollection" as const, features };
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
