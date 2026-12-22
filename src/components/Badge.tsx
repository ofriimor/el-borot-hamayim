import type { Achievement, Rule } from "@/lib/achievements";

/**
 * An achievement is a small window onto the trail, drawn in the hand of the pack in the logo: one dark outline, flat
 * colour. Until it is earned the window is a pencil sketch, and the colour rises in it like water as you get closer.
 */
const INK = "#253C40", RED = "#D34C5B", CREAM = "#F4F0E6", OLIVE = "#7E906A", MOSS = "#A3B596", EARTH = "#B88157", SAND = "#E3C08E", TEAL = "#4E8486", WATER = "#8FC3D8";
const WINDOW = "M4 112V50A44 46 0 0 1 92 50V112Q92 116 88 116H8Q4 116 4 112Z";

/** [sky, far hills, sun or moon] through the day. */
const HOURS = [
  ["#F6E3BE", "#D9C79A", RED],
  ["#A9D5E8", "#8DB3B4", CREAM],
  ["#F2B98F", "#C98C72", "#FBEFD2"],
  ["#7FA9BC", "#5F8892", "#F6E3BE"],
  ["#31545F", "#46707A", CREAM],
] as const;

const line = { stroke: INK, strokeWidth: 2.2, strokeLinejoin: "round", strokeLinecap: "round" } as const;

const SCENE: Record<Rule, (far: string) => React.ReactNode> = {
  // A boot on the path
  walks: (far) => (
    <>
      <path d="M0 78Q22 62 46 72T100 66V120H0Z" fill={far} {...line} />
      <path d="M0 94Q30 86 56 91T100 88V120H0Z" fill={OLIVE} {...line} />
      <path d="M29 41L51 38C51 47 53 54 58 59C64 64 76 64 79 73Q80 78 79 84H28C31 70 32 56 29 41Z" fill={EARTH} {...line} />
      <path d="M61 61C68 64 77 65 79 73Q80 78 79 84H63C66 76 66 68 61 61Z" fill={SAND} {...line} />
      <path d="M27 36Q39 30 52 33Q54 38 51 42Q39 40 30 44Q26 41 27 36Z" fill={CREAM} {...line} />
      <path d="M25 84H81V90Q81 93 78 93H70L67 90H60L57 93H50L47 90H42L39 93H28Q25 93 25 90Z" fill={INK} {...line} />
      <path d="M43 49L53 46M44 56L55 53M45 63L60 60" fill="none" stroke={RED} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  // The painted mark on a rock
  routes: (far) => (
    <>
      <path d="M0 72Q26 50 50 64T100 56V120H0Z" fill={far} {...line} />
      <path d="M0 96Q34 86 100 93V120H0Z" fill={OLIVE} {...line} />
      <path d="M21 97Q17 76 27 58Q34 45 48 44Q63 43 70 57Q79 76 76 97Q48 103 21 97Z" fill={SAND} {...line} />
      <path d="M63 50Q76 70 73 97" fill="none" {...line} strokeWidth="1.6" />
      <g transform="rotate(-5 46 72)">
        <rect x="32" y="58" width="28" height="9" fill="#fff" />
        <rect x="32" y="67" width="28" height="9" fill={RED} />
        <rect x="32" y="76" width="28" height="9" fill="#fff" />
        <rect x="32" y="58" width="28" height="27" rx="1.5" fill="none" {...line} strokeWidth="1.8" />
      </g>
      <path d="M12 99Q11 92 8 89M13 99Q14 91 18 88M82 98Q81 91 78 89M84 98Q85 90 89 87" fill="none" {...line} strokeWidth="1.8" />
    </>
  ),
  // A path to the horizon
  km: (far) => (
    <>
      <path d="M0 62Q20 46 40 58T74 50T100 58V120H0Z" fill={far} {...line} />
      <path d="M0 72Q36 58 100 70V120H0Z" fill={MOSS} {...line} />
      <path d="M51 64C62 69 66 72 52 77C32 84 22 90 34 98C42 104 44 110 38 120H76C80 108 74 101 62 95C50 89 56 85 65 80C76 74 72 68 53 64Z" fill={CREAM} {...line} />
      <path d="M0 92Q12 86 22 94T30 120H0Z" fill={OLIVE} {...line} />
      <path d="M100 82Q82 82 78 96T88 120H100Z" fill={OLIVE} {...line} />
      <path d="M15 87V77M15 80C8 79 8 70 11 63Q15 56 19 63C22 70 22 79 15 80Z" fill="#56663F" {...line} strokeWidth="1.9" />
    </>
  ),
  // The signpost at the end of a long trail
  trails: (far) => (
    <>
      <path d="M0 78L22 56L38 70L60 48L100 82V120H0Z" fill={far} {...line} />
      <path d="M0 97Q40 85 100 95V120H0Z" fill={OLIVE} {...line} />
      <path d="M45 34Q48 31 51 34V104H45Z" fill={EARTH} {...line} />
      <path d="M31 41H68L77 49L68 57H31Z" fill={RED} {...line} />
      <path d="M65 62H30L21 70L30 78H65Z" fill={CREAM} {...line} />
      <path d="M38 49H61M36 70H58" fill="none" stroke={CREAM} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M36 70H58" fill="none" {...line} strokeWidth="2.4" />
      <path d="M36 105Q38 97 47 98Q58 96 61 105Z" fill={SAND} {...line} />
    </>
  ),
  // The snow, the desert and the sea in one picture
  regions: (far) => (
    <>
      <path d="M-4 84L26 46L40 62L52 50L84 84Z" fill={far} {...line} />
      <path d="M26 46L36 57.500L30 60L25 56L19 61L16.5 58Z" fill="#fff" {...line} strokeWidth="1.9" />
      <path d="M34 90Q56 66 100 76V120H34Z" fill={SAND} {...line} />
      <path d="M0 86Q36 82 56 94T100 104V120H0Z" fill={TEAL} {...line} />
      <path d="M10 95Q16 92 22 95T34 95M22 105Q28 102 34 105T46 105T58 107" fill="none" stroke={WATER} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M69 92C70 78 69 68 66 58L70 57C74 68 75 80 74 93Z" fill={EARTH} {...line} strokeWidth="1.9" />
      <path d="M68 58C60 50 52 54 50 62C57 58 62 58 68 58C58 60 56 68 58 73C62 66 65 62 68 58C74 60 80 66 79 74C85 67 80 58 68 58C76 54 84 55 88 61C88 51 77 47 68 58C68 48 60 43 54 46C61 48 65 52 68 58Z" fill="#6F825C" {...line} strokeWidth="1.8" />
    </>
  ),
  // The top
  climb: (far) => (
    <>
      <path d="M0 88L20 64L34 78L70 56L100 86V120H0Z" fill={far} {...line} />
      <path d="M2 120L44 46Q47 42 50 46L96 120Z" fill={TEAL} {...line} />
      <path d="M44 46Q47 42 50 46L62 65L54 62L49 70L42 62L35 68L32.5 66.500Z" fill="#fff" {...line} />
      <path d="M47 44V22" fill="none" {...line} strokeWidth="2.6" />
      <path d="M48 22Q56 18 62 23T73 23L69 30L73 36Q66 38 61 35T48 36Z" fill={RED} {...line} />
      <path d="M0 108Q28 96 52 104T100 100V120H0Z" fill={OLIVE} {...line} />
    </>
  ),
  // The pack itself, by the fire
  points: (far) => (
    <>
      <path d="M0 74Q24 54 48 68T100 60V120H0Z" fill={far} {...line} />
      <path d="M0 97Q40 88 100 95V120H0Z" fill={OLIVE} {...line} />
      <ellipse cx="48" cy="103" rx="29" ry="4" fill={INK} opacity=".3" />
      <image href="/brand/pack-256.png" x="16" y="39" width="65" height="65" />
    </>
  ),
};

function Picture({ a, id, className, style }: { a: Achievement; id: string; className?: string; style?: React.CSSProperties }) {
  const [sky, far, sun] = HOURS[Math.min(a.hour, HOURS.length - 1)];
  const night = a.hour >= 4;
  return (
    <svg viewBox="0 0 96 120" className={`absolute inset-0 h-full w-full ${className ?? ""}`} style={style}>
      <clipPath id={id}>
        <path d={WINDOW} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect width="96" height="120" fill={sky} />
        {night && [[24, 34], [36, 20], [64, 40], [78, 52], [16, 52], [82, 38]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 2 ? 1 : 1.5} fill={CREAM} />)}
        <circle cx={a.slot % 2 || a.rule === "climb" ? 27 : 68} cy="34" r="8.5" fill={sun} {...line} />
        {SCENE[a.rule](far)}
      </g>
      <path d={WINDOW} fill="none" stroke={INK} strokeWidth="3" />
      <path d="M8.5 111V50A39.5 41.5 0 0 1 87.5 50V111Z" fill="none" stroke={CREAM} strokeWidth="1.8" opacity=".9" />
    </svg>
  );
}

export default function Badge({ a, size = 84 }: { a: Achievement; size?: number }) {
  // The colour starts at the sill, so the first steps already show.
  const level = a.earned ? 100 : a.progress > 0 ? 12 + a.progress * 78 : 0;
  return (
    <span className="relative block shrink-0" style={{ width: size, height: size * 1.25 }} aria-hidden="true">
      {!a.earned && <Picture a={a} id={`w-${a.id}-s`} className="badge-sketch" />}
      {level > 0 && <Picture a={a} id={`w-${a.id}`} className={a.earned ? "" : "badge-level"} style={a.earned ? undefined : { clipPath: `inset(${100 - level}% 0 0 0)` }} />}
    </span>
  );
}
