import { REGION_NAMES } from "@/lib/regions";
import { heDate } from "@/lib/shareCard";
import { fitLine, twoLines, type Stamp as StampInfo } from "@/lib/stamps";
import type { Region } from "@/lib/types";

/** Each part of the country has its own ink and its own frame, like border posts do. Drawn on a 160 × 160 field. */
const GREEN = "#56663F", TEAL = "#38696F", EARTH = "#8A5A35", RED = "#A93947", SLATE = "#253C40";
const CIRCLE = "M80 6A74 74 0 1 1 80 154A74 74 0 1 1 80 6Z";
const HEXAGON = "M38 9H122Q128 9 130 14L154 74Q156 80 154 86L130 146Q128 151 122 151H38Q32 151 30 146L6 86Q4 80 6 74L30 14Q32 9 38 9Z";
const TICKET = "M22 12H138A12 12 0 0 0 150 24V136A12 12 0 0 0 138 148H22A12 12 0 0 0 10 136V24A12 12 0 0 0 22 12Z";
const ARCH = "M12 142V74A68 66 0 0 1 148 74V142Q148 150 140 150H20Q12 150 12 142Z";
const SQUARE = "M28 10H132Q150 10 150 28V132Q150 150 132 150H28Q10 150 10 132V28Q10 10 28 10Z";
const OCTAGON = "M42 8H118L152 42V118L118 152H42L8 118V42Z";
/** `w`: how wide the name may be inside the frame. */
const LOOK: Record<Region, { ink: string; d: string; w: number }> = {
  golan: { ink: GREEN, d: HEXAGON, w: 108 },
  galilee: { ink: GREEN, d: CIRCLE, w: 112 },
  valleys: { ink: TEAL, d: SQUARE, w: 122 },
  coast: { ink: TEAL, d: CIRCLE, w: 112 },
  jerusalem: { ink: EARTH, d: ARCH, w: 120 },
  shfela: { ink: EARTH, d: OCTAGON, w: 118 },
  deadsea: { ink: EARTH, d: HEXAGON, w: 108 },
  negev: { ink: RED, d: TICKET, w: 120 },
  arava: { ink: RED, d: ARCH, w: 120 },
  national: { ink: SLATE, d: OCTAGON, w: 118 },
};

const seedOf = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
/** Small steady tilt, so a page of stamps looks stamped by hand and stays the same every time. */
export const tiltOf = (id: string) => ((seedOf(id) >>> 5) % 13) - 6;

export default function Stamp({ s, size = 150, className = "" }: { s: StampInfo; size?: number | string; className?: string }) {
  const { ink, d, w } = LOOK[s.region];
  const seed = seedOf(s.id);
  const mask = `ink-${s.id.replace(/[^\w-]/g, "")}`;
  const name = twoLines(s.name);
  const longest = Math.max(...name.map((x) => x.length));
  const font = Math.min(name.length > 1 ? 15.5 : 19, w / (longest * 0.6));
  // Spots where the ink did not take. Only on the frame and the line: the words stay whole.
  const worn = Array.from({ length: 20 }, (_, i) => {
    const r = Math.imul(seed ^ (i * 7919), 2654435761) >>> 0;
    return [r % 160, (r >>> 8) % 160, 0.5 + ((r >>> 16) % 22) / 10] as const;
  });
  const y = name.length > 1 ? 106 : 110;
  return (
    <svg viewBox="0 0 160 160" width={size} height={size} className={className} aria-hidden="true">
      <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="160" height="160">
        <rect width="160" height="160" fill="#fff" />
        {worn.map(([x, w, r], i) => (
          <ellipse key={i} cx={x} cy={w} rx={r * 1.6} ry={r * 0.7} fill="#000" fillOpacity=".75" transform={`rotate(${i * 37} ${x} ${w})`} />
        ))}
      </mask>
      <g mask={`url(#${mask})`} fill="none" stroke={ink} strokeLinejoin="round" strokeLinecap="round">
        <path d={d} strokeWidth="3.4" />
        <path d={d} strokeWidth="1.1" transform="translate(80 80) scale(.915) translate(-80 -80)" />
        <path d={fitLine(s.lines, 62, 40)} strokeWidth="2.7" transform="translate(49 44)" />
      </g>
      <g fill={ink} stroke="none" textAnchor="middle" direction="rtl" fontFamily="Borot, Rubik, system-ui">
        <text x="80" y="36" fontSize={REGION_NAMES[s.region].length > 15 && s.region !== "jerusalem" ? 8.8 : 10} fontWeight="600">
          {s.region === "jerusalem" ? "הרי יהודה" : REGION_NAMES[s.region]}
        </text>
        {name.map((x, i) => (
          <text key={i} x="80" y={y + i * (font + 1)} fontSize={font} fontWeight="800">
            {x}
          </text>
        ))}
        <text x="80" y={name.length > 1 ? 138 : 130} fontSize={s.part ? 9.2 : 11} fontWeight="600">
          {s.part ? `${s.part.replace(" מקטעים", s.part.includes("מתוך") ? "" : " מקטעים")} · ` : ""}
          {heDate(s.date)}
        </text>
      </g>
    </svg>
  );
}
