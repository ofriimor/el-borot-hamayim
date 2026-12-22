import type { Progress } from "./data";
import type { Line, Region, Segment, Trail } from "./types";

/** One stamp in the passport: a route that was walked, with its own line. Worked out from the journal; nothing is stored. */
export interface Stamp {
  id: string;
  name: string;
  region: Region;
  date: string;
  /** "3 מתוך 56 מקטעים" while a long trail is on the way. */
  part: string | null;
  lines: Line[];
}

const outline = (t: Trail): Line[] => (t.shape?.length ? t.shape : t.lines);

/** Newest first. A long trail has one stamp, which carries the day it was last walked. */
export function stampsOf(trails: Trail[], p: Progress): Stamp[] {
  const last = new Map<string, string>();
  for (const x of p.ledger) if (x.date > (last.get(x.trailId) ?? "")) last.set(x.trailId, x.date);
  return trails
    .flatMap((t): Stamp[] => {
      const b = p.byTrail.get(t.id);
      const date = last.get(t.id);
      if (!b?.done || !date) return [];
      return [{ id: t.id, name: t.nameHe, region: t.region ?? "national", date, part: b.done < b.total ? `${b.done} מתוך ${b.total} מקטעים` : null, lines: outline(t) }];
    })
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? -1 : 1));
}

/** The stamp of the hike being saved now. */
export function stampFor(t: Trail, segs: Segment[], date: string): Stamp {
  const one = segs.length === 1 && t.segments.length > 1 ? segs[0] : null;
  const part = t.segments.length > 1 && segs.length < t.segments.length ? (one ? `מקטע ${one.n}` : `${segs.length} מקטעים`) : null;
  return { id: t.id, name: t.nameHe, region: one?.region ?? t.region ?? "national", date, part, lines: one ? one.lines : outline(t) };
}

/** A line drawn to fit a box, in true proportions, light enough for a small picture. */
export function fitLine(lines: Line[], w: number, h: number): string {
  const all = lines.flat();
  if (all.length < 2) return "";
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of all) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
  const s = Math.min(w / ((x1 - x0) * k || 1e-9), h / (y1 - y0 || 1e-9));
  const ox = (w - (x1 - x0) * k * s) / 2,
    oy = (h - (y1 - y0) * s) / 2;
  const step = Math.max(1, Math.ceil(all.length / 160));
  return lines
    .map((l) =>
      l
        .filter((_, i) => i % step === 0 || i === l.length - 1)
        .map(([x, y], i) => `${i ? "L" : "M"}${(ox + (x - x0) * k * s).toFixed(1)} ${(oy + (y1 - y) * s).toFixed(1)}`)
        .join(""),
    )
    .join("");
}

/** A long name in two balanced lines. */
export function twoLines(name: string): string[] {
  if (name.length <= 13) return [name];
  const tidy = (x: string) => x.replace(/^[-–·]\s+|\s+[-–·]$/g, "");
  const words = name.split(" ");
  let best = [name],
    d = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = tidy(words.slice(0, i).join(" ")),
      b = tidy(words.slice(i).join(" "));
    const m = Math.max(a.length, b.length);
    if (m < d) [best, d] = [[a, b], m];
  }
  return best;
}
