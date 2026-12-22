import fs from "node:fs";
import path from "node:path";
import type { LocalRoute, Photo, Trail } from "./types";
import { REGION_NAMES } from "./regions";

/** What a search engine, a shared link or the browser tab needs to know about each trail. Build time only. */
export interface TrailCardInfo {
  id: string;
  name: string;
  line: string;
  photo: Photo | null;
  start: [number, number] | null;
  km: number | null;
}
/** The two offline shells (public/sw.js) are built from this address. */
export const ANY_TRAIL = "ebh-any-trail";

let cache: Map<string, TrailCardInfo> | null = null;
export function catalog(): Map<string, TrailCardInfo> {
  if (cache) return cache;
  const d = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/compiled/trails.json"), "utf8")) as { trails: Trail[]; local: LocalRoute[] };
  const m = new Map<string, TrailCardInfo>();
  const line = (km: number | null | undefined, round: boolean | null, region?: keyof typeof REGION_NAMES | null) =>
    [km ? `${km < 20 ? +km.toFixed(1) : Math.round(km)} ק״מ` : "", round == null ? "" : round ? "מסלול מעגלי" : "מסלול קווי", region ? REGION_NAMES[region] : ""].filter(Boolean).join(", ");
  for (const t of d.trails) m.set(t.id, { id: t.id, name: t.nameHe, line: line(t.official.distanceKm ?? t.computedKm, null, t.region), photo: t.photo ?? null, start: t.start ?? t.lines[0]?.[0] ?? null, km: t.official.distanceKm ?? t.computedKm ?? null });
  for (const l of d.local) {
    const x: TrailCardInfo = { id: `osm-${l.id}`, name: l.n, line: line(l.km, !!l.rt, l.reg), photo: l.photo ?? null, start: l.c ?? null, km: l.km ?? null };
    m.set(x.id, x);
  }
  return (cache = m);
}
export const SITE = "https://el-borot-hamayim.vercel.app";
