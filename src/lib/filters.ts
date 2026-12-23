import type { Difficulty, Region, Trail } from "./types";
import type { Progress } from "./data";
import { hasGrade } from "./difficulty";
import { search } from "./search";

export type Tab = "all" | "day" | "long" | "loved" | "todo" | "done";
export const TABS: { v: Tab; l: string }[] = [
  { v: "day", l: "מסלולי יום" },
  { v: "long", l: "שבילים ארוכים" },
  { v: "loved", l: "שאהבתי" },
];

/** A day route: a single-day local walk. Long/regional trails and multi-day loops are "long". */
export const isDayRoute = (t: Trail) => t.kind === "local" && !t.multiDay;

export interface Filters {
  q: string;
  region: Region | "";
  difficulty: Difficulty | "";
  dist: "" | "xs" | "short" | "mid" | "long";
  type: "" | "loop" | "linear";
  season: "" | "סתיו" | "חורף" | "אביב" | "קיץ";
  status: "" | "done" | "progress" | "todo";
}

export const EMPTY_FILTERS: Filters = { q: "", region: "", difficulty: "", dist: "", type: "", season: "", status: "" };

export function trailKm(t: Trail): number | null {
  return t.official.distanceKm ?? t.computedKm ?? null;
}

export function isLoop(t: Trail): boolean | null {
  if (t.official.circular != null) return t.official.circular;
  if (t.startKind === "onroute") return true;
  return t.end ? false : null;
}

/** The routes you hearted, the latest first. A heart on a part of a long trail brings the whole trail. */
export function loved(trails: Trail[], mine: Set<string>): Trail[] {
  const at = new Map([...mine].map((id, i) => [id, i]));
  const when = (t: Trail) => Math.max(at.get(t.id) ?? -1, ...t.segments.map((s) => at.get(s.id) ?? -1));
  return trails.filter((t) => when(t) >= 0).sort((a, b) => when(b) - when(a));
}

export function tabFilter(trails: Trail[], tab: Tab, p: Progress): Trail[] {
  return trails.filter((t) => {
    const b = p.byTrail.get(t.id);
    const done = b ? b.done : 0,
      total = b ? b.total : 0;
    if (tab === "day") return isDayRoute(t);
    if (tab === "long") return !isDayRoute(t);
    if (tab === "todo") return !(total && done === total);
    if (tab === "done") return !!total && done === total;
    return true;
  });
}

/** What fits the filters. With a search, the closest names come first. */
export function applyFilters(trails: Trail[], f: Filters, p: Progress): Trail[] {
  return search(trails, f.q).filter((t) => {
    if (f.region && t.region !== f.region) return false;
    if (f.difficulty && !hasGrade(t, f.difficulty)) return false;
    if (f.dist) {
      const km = trailKm(t);
      if (km == null) return false;
      if (f.dist === "xs" && km >= 5) return false;
      if (f.dist === "short" && (km < 5 || km >= 15)) return false;
      if (f.dist === "mid" && (km < 15 || km > 60)) return false;
      if (f.dist === "long" && km <= 60) return false;
    }
    if (f.type) {
      const loop = isLoop(t);
      if (loop == null || loop !== (f.type === "loop")) return false;
    }
    if (f.season) {
      const s = t.official.seasons;
      if (!s || !(s.includes(f.season) || s.includes("כל השנה"))) return false;
    }
    if (f.status) {
      const b = p.byTrail.get(t.id);
      const done = b ? b.done : 0,
        total = b ? b.total : 0;
      if (f.status === "done" && !(total && done === total)) return false;
      if (f.status === "progress" && !(done > 0 && done < total)) return false;
      if (f.status === "todo" && done > 0) return false;
    }
    return true;
  });
}

export function activeFilterCount(f: Filters) {
  return (["region", "difficulty", "dist", "type", "season", "status"] as const).filter((k) => f[k]).length;
}
