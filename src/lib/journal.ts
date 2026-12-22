import type { SegmentIndexEntry } from "./rewards";
import type { Activity, Trail } from "./types";

/**
 * How an activity is named everywhere (journal, share card, toasts).
 * The segment is the unit of completion: one segment of a long trail is shown as
 * that segment, never as the whole trail.
 */
export interface ActivityLabel {
  trail: Trail | null;
  title: string; // the trail (parent) name, or a fallback
  sub: string | null; // "מקטע 4 · …", "3 מקטעים"
}

export function labelActivity(a: Activity, index: Map<string, SegmentIndexEntry>, trails: Trail[]): ActivityLabel {
  const entries = a.segmentIds.map((id) => index.get(id)).filter(Boolean) as SegmentIndexEntry[];
  if (a.wholeTrailId) {
    const t = trails.find((x) => x.id === a.wholeTrailId) ?? entries[0]?.trail ?? null;
    return { trail: t, title: t?.nameHe ?? a.title ?? "טיול", sub: null };
  }
  if (!entries.length) return { trail: null, title: a.title || "טיול", sub: null };
  const trailIds = [...new Set(entries.map((e) => e.trail.id))];
  if (trailIds.length > 1) return { trail: entries[0].trail, title: a.title || `${trailIds.length} מסלולים`, sub: entries.map((e) => e.trail.nameHe).slice(0, 3).join(" · ") };
  const t = entries[0].trail;
  if (t.segments.length === 1) return { trail: t, title: t.nameHe, sub: null };
  if (entries.some((e) => e.all)) return { trail: t, title: t.nameHe, sub: null };
  if (entries.length === 1) return { trail: t, title: t.nameHe, sub: `מקטע ${entries[0].seg.n} · ${entries[0].seg.nameHe}` };
  if (entries.length === t.segments.length) return { trail: t, title: t.nameHe, sub: null };
  const ns = entries.map((e) => e.seg.n).sort((x, y) => x - y);
  return { trail: t, title: t.nameHe, sub: `מקטעים ${ns.join(", ")}` };
}
