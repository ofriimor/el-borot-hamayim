import { lineKm, haversineKm } from "./geo";
import type { FlowPart, Line, MarkKey, Marking } from "./types";

type Mark = Marking & { ink: string; short: string };
const one = (c: string, he: string): Mark => ({ s: ["#FFFFFF", c, "#FFFFFF"], he: `לבן-${he}-לבן`, ink: c, short: he });

/** The painted marks a walker meets in Israel. `ink` paints the line on the map, `short` is how people say it. */
export const MARKS: Record<Exclude<MarkKey, null>, Mark> = {
  red: one("#DA525D", "אדום"),
  blue: one("#3E7CB1", "כחול"),
  green: one("#4E8A3E", "ירוק"),
  black: one("#2A2F31", "שחור"),
  orange: one("#E08A2B", "כתום"),
  purple: one("#8B5CB8", "סגול"),
  int: { s: ["#FFFFFF", "#3E7CB1", "#E08A2B"], he: "לבן-כחול-כתום", ink: "#E08A2B", short: "שביל ישראל" },
  golan: { s: ["#FFFFFF", "#3E7CB1", "#4E8A3E"], he: "לבן-כחול-ירוק", ink: "#4E8A3E", short: "שביל הגולן" },
};
export const UNMARKED_INK = "#64787A";
export const inkOf = (m: MarkKey) => (m ? MARKS[m].ink : UNMARKED_INK);
/** The colour a whole-route marking paints with: its middle stripe, or the last one when the middle is blue beside another colour. */
export const markingInk = (m?: Marking | null) => (!m ? null : m.s[2] && m.s[2] !== m.s[0] ? m.s[2] : m.s[1] ?? null);
export const nameOf = (m: MarkKey) => (m ? MARKS[m].short : "קטע בלי סימון");

/** Cuts a route's line where its marking changes. Works on a single continuous line; otherwise returns null. */
export function paint(lines: Line[], flow: FlowPart[] | undefined | null): { m: MarkKey; line: Line; from: number; to: number }[] | null {
  if (!flow?.length || lines.length !== 1 || lines[0].length < 2) return null;
  const line = lines[0];
  const scale = lineKm(line) / flow.reduce((a, [, km]) => a + km, 0);
  const out: { m: MarkKey; line: Line; from: number; to: number }[] = [];
  let i = 1,
    at = 0, // km walked up to `here`
    here = line[0],
    end = 0;
  flow.forEach(([m, km], k) => {
    const from = end;
    end += km * scale;
    const part: Line = [here];
    const last = k === flow.length - 1;
    while (i < line.length) {
      const d = haversineKm(here, line[i]);
      if (!last && at + d > end) {
        const f = d ? (end - at) / d : 0;
        here = [here[0] + (line[i][0] - here[0]) * f, here[1] + (line[i][1] - here[1]) * f];
        at = end;
        part.push(here);
        break;
      }
      at += d;
      here = line[i++];
      part.push(here);
    }
    if (part.length > 1) out.push({ m, line: part, from, to: end });
  });
  return out;
}
