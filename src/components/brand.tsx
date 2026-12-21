import type { CSSProperties } from "react";

/**
 * Brand mark — "המוצ׳ילה שהשביל בתוכה".
 * A leather hiking pack whose front pocket is a window onto a trail climbing to the sun:
 * the passport you carry, and every trail you have walked packed inside it.
 * Earth browns for the pack, תכלת for the sky. See docs/brand.md.
 */
type PackColours = { body: [string, string, string]; lid: [string, string]; strap: string; stitch: string; side: [string, string]; sky: [string, string]; hill: [string, string]; hi: string; sun: string };
const PACK_COLOURS: PackColours = {
  body: ["#9A6440", "#8A5636", "#6F432A"],
  lid: ["#6E4328", "#5A341F"],
  strap: "#3E2416",
  stitch: "#E9D8C2",
  side: ["#B2D2DE", "#8FB8C8"],
  sky: ["#CFE4EC", "#9CC5D4"],
  hill: ["#C9A27A", "#9A6440"],
  hi: "#B57E57",
  sun: "#F7F3EE",
};
const MUTED: PackColours = {
  body: ["#DCD4C9", "#D3CABE", "#C7BDB0"],
  lid: ["#C9BFB2", "#BDB2A4"],
  strap: "#AFA496",
  stitch: "#F2ECE4",
  side: ["#E4DED6", "#D8D1C7"],
  sky: ["#EEEAE4", "#E2DCD3"],
  hill: ["#D3CABE", "#C3B8AA"],
  hi: "#E6DFD6",
  sun: "#F7F3EE",
};

let uid = 0;
function PackArt({ c, animated, sidesOnSky = false }: { c: PackColours; animated?: boolean; sidesOnSky?: boolean }) {
  const id = `pk${(uid = (uid + 1) % 1e6)}`;
  const a = (name: string, delay: number, dur = 0.6): CSSProperties | undefined =>
    animated ? { animation: `${name} ${dur}s ${delay}s cubic-bezier(.34,1.3,.5,1) both` } : undefined;
  const side = sidesOnSky ? ["#F7F3EE", "#E6D5BF"] : c.side;
  return (
    <>
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={c.body[0]} />
          <stop offset=".55" stopColor={c.body[1]} />
          <stop offset="1" stopColor={c.body[2]} />
        </linearGradient>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.lid[0]} />
          <stop offset="1" stopColor={c.lid[1]} />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.sky[0]} />
          <stop offset="1" stopColor={c.sky[1]} />
        </linearGradient>
        {animated && (
          <mask id={`${id}m`} maskUnits="userSpaceOnUse" x="0" y="0" width="160" height="180">
            <path d="M58 146c6-5 13-4 16-9s7-9 13-9 6-6 8-9" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" strokeDasharray="70" strokeDashoffset="70" style={{ animation: "pack-trail .8s .55s ease-out forwards" }} />
          </mask>
        )}
        <clipPath id={`${id}w`}>
          <rect x="50" y="98" width="60" height="44" rx="13" />
        </clipPath>
      </defs>
      <g style={animated ? { transformOrigin: "80px 160px", animation: "pack-drop .7s cubic-bezier(.34,1.4,.5,1) both" } : undefined}>
        <path d="M70 26c0-9 20-9 20 0" fill="none" stroke={c.strap} strokeWidth="5" strokeLinecap="round" />
        <path d="M42 52c-9 14-12 36-10 62" fill="none" stroke={c.strap} strokeWidth="9" strokeLinecap="round" />
        <path d="M118 52c9 14 12 36 10 62" fill="none" stroke={c.strap} strokeWidth="9" strokeLinecap="round" />
        <path d="M36 100h-6c-7 0-11 5-11 12v30c0 8 5 13 13 13h6z" fill={side[0]} />
        <path d="M124 100h6c7 0 11 5 11 12v30c0 8-5 13-13 13h-6z" fill={side[1]} />
        <path d="M20 114h16M140 114h-16" stroke="#fff" strokeOpacity=".6" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M52 38h56c12 0 19 7 20 19l4 86c.6 12-6 19-18 19H46c-12 0-18.6-7-18-19l4-86c1-12 8-19 20-19z" fill={`url(#${id}b)`} />
        <path d="M40 70c-1 20-2 46-3 70" stroke={c.hi} strokeWidth="3" strokeLinecap="round" opacity=".6" />
        <g style={animated ? { transformOrigin: "80px 78px", animation: "pack-lid .9s .35s ease-in-out both" } : undefined}>
          <path d="M38 50c2-14 16-22 42-22s40 8 42 22l1.5 20c.4 6-3 9-9 9H45.5c-6 0-9.4-3-9-9z" fill={`url(#${id}l)`} />
          <path d="M46 60s10-6 34-6 34 6 34 6" fill="none" stroke={c.stitch} strokeWidth="1.8" strokeDasharray="3 3.5" strokeLinecap="round" opacity=".9" />
          <path d="M52 40c6-3 15-5 28-5" stroke={c.hi} strokeWidth="3" strokeLinecap="round" opacity=".55" />
        </g>
        <path d="M60 74v18M100 74v18" stroke={c.strap} strokeWidth="5.5" strokeLinecap="round" />
        <rect x="55" y="85" width="10" height="8" rx="2.4" fill={c.stitch} />
        <rect x="95" y="85" width="10" height="8" rx="2.4" fill={c.stitch} />
        <rect x="48" y="96" width="64" height="48" rx="15" fill={c.lid[1]} opacity=".35" />
        <rect x="50" y="98" width="60" height="44" rx="13" fill={`url(#${id}s)`} />
        <g clipPath={`url(#${id}w)`}>
          <circle cx="94" cy="112" r="6" fill={c.sun} opacity=".95" style={a("pack-sun", 0.75, 0.7)} />
          <path d="M44 134l16-16 9 8 14-15 30 25v12H44z" fill={c.hill[0]} />
          <path d="M44 140l20-12 12 6 16-9 24 15v8H44z" fill={c.hill[1]} />
          <path
            d="M58 146c6-5 13-4 16-9s7-9 13-9 6-6 8-9"
            fill="none"
            stroke={c.sun}
            strokeWidth="2.4"
            strokeDasharray="1 4.2"
            strokeLinecap="round"
            mask={animated ? `url(#${id}m)` : undefined}
          />
        </g>
        <rect x="50" y="98" width="60" height="44" rx="13" fill="none" stroke={c.stitch} strokeWidth="1.6" strokeDasharray="3 3.5" opacity=".85" />
        <path d="M80 92v6" stroke={c.stitch} strokeWidth="2.2" strokeLinecap="round" />
      </g>
    </>
  );
}

/** App mark: the pack, alone or on its תכלת tile. */
export function LogoMark({ size = 40, animated = false, className = "", tile = true }: { size?: number; animated?: boolean; className?: string; tile?: boolean; onLight?: boolean }) {
  return (
    <svg viewBox={tile ? "-10 -6 180 180" : "0 14 160 160"} width={size} height={size} className={className} aria-hidden="true">
      {tile && <rect x="-10" y="-6" width="180" height="180" rx="42" fill="#B2D2DE" />}
      {!tile && <ellipse cx="80" cy="166" rx="48" ry="5.5" fill="#2A1F18" opacity=".13" style={animated ? { animation: "pack-shadow .7s cubic-bezier(.34,1.4,.5,1) both", transformOrigin: "80px 166px" } : undefined} />}
      <PackArt c={PACK_COLOURS} animated={animated} sidesOnSky={tile} />
    </svg>
  );
}

export function Wordmark({ className = "", size = "text-xl" }: { className?: string; size?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark size={34} />
      <span className={`font-display ${size} leading-none text-slate`}>אל בורות המים</span>
    </span>
  );
}

/** The מוצ׳ילה — the app's unit of reward. Same illustration as the mark. */
export type BackpackTone = "red" | "green" | "water" | "sand" | "deep";
export function Backpack({ size = 64, muted = false, className = "", title }: { size?: number; muted?: boolean; tone?: BackpackTone; className?: string; title?: string }) {
  return (
    <svg viewBox="16 22 128 142" width={size} height={(size * 142) / 128} className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      <PackArt c={muted ? MUTED : PACK_COLOURS} />
    </svg>
  );
}

// ---------------- Landscape illustration ----------------
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

const PALETTES: Record<string, { sky: string; sun: string; layers: string[] }> = {
  north: { sky: "#DCEBF1", sun: "#F7F3EE", layers: ["#B2D2DE", "#9BB8A0", "#6F8F6A", "#3F5A3C"] },
  center: { sky: "#DCEBF1", sun: "#F7F3EE", layers: ["#C9DCE3", "#C9A27A", "#9A6440", "#5A341F"] },
  desert: { sky: "#E8F1F4", sun: "#F7E7CF", layers: ["#E6D5BF", "#D9B48A", "#B98252", "#7A4A2A"] },
  dusk: { sky: "#CFE4EC", sun: "#F7F3EE", layers: ["#B2D2DE", "#8FB8C8", "#5E8FA3", "#2E241D"] },
};

export function paletteForRegion(region: string | null | undefined): keyof typeof PALETTES {
  if (region === "negev" || region === "arava") return "desert";
  if (region === "golan" || region === "galilee") return "north";
  if (region === "national") return "dusk";
  return "center";
}

export function Landscape({
  seed = 7,
  palette = "north",
  className = "",
  animated = false,
}: {
  seed?: number;
  palette?: keyof typeof PALETTES;
  className?: string;
  animated?: boolean;
}) {
  const p = PALETTES[palette];
  const r = rng(seed);
  const W = 1200,
    H = 600;
  const ridge = (base: number, amp: number, freq: number) => {
    const ph1 = r() * 10,
      ph2 = r() * 10,
      ph3 = r() * 10;
    const pts: string[] = [];
    for (let x = 0; x <= W; x += 20) {
      const t = x / W;
      const y =
        base +
        amp * Math.sin(t * freq + ph1) * 0.6 +
        amp * 0.3 * Math.sin(t * freq * 2.7 + ph2) +
        amp * 0.12 * Math.sin(t * freq * 7.3 + ph3);
      pts.push(`${x},${y.toFixed(1)}`);
    }
    return `M0,${H} L${pts.join(" L")} L${W},${H} Z`;
  };
  const sunX = 250 + r() * 700;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <rect width={W} height={H} fill={p.sky} />
      <circle cx={sunX} cy={170} r={62} fill={p.sun} opacity=".9" />
      {p.layers.map((fill, i) => (
        <path
          key={i}
          d={ridge(260 + i * 85, 70 - i * 8, 3 + i * 1.3)}
          fill={fill}
          style={
            animated
              ? { animation: `drift${i % 2} ${26 + i * 8}s ease-in-out infinite alternate`, transformOrigin: "center" }
              : undefined
          }
        />
      ))}
      {animated && (
        <style>{`@keyframes drift0{from{transform:translateX(-18px)}to{transform:translateX(18px)}}@keyframes drift1{from{transform:translateX(14px)}to{transform:translateX(-14px)}}`}</style>
      )}
    </svg>
  );
}
