/**
 * Brand mark — the red hiking pack with its rolled mat and water bottle (docs/brand.md).
 * The logo is used as the original artwork (public/brand/pack-*.png, background removed) so it
 * looks exactly as designed; Splash.tsx animates a vector redraw of it before the image settles in.
 */
function packSrc(px: number) {
  const need = px * 2; // retina
  return need <= 64 ? "/brand/pack-64.png" : need <= 128 ? "/brand/pack-128.png" : need <= 256 ? "/brand/pack-256.png" : "/brand/pack-512.png";
}

/** App mark: the pack, alone or on its light-blue tile. */
export function LogoMark({ size = 40, className = "", tile = true }: { size?: number; animated?: boolean; className?: string; tile?: boolean; onLight?: boolean }) {
  return (
    <span className={`inline-grid shrink-0 place-items-center ${tile ? "rounded-[24%] bg-sky" : ""} ${className}`} style={{ width: size, height: size }} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={packSrc(size)} alt="" width={tile ? size * 0.82 : size} height={tile ? size * 0.82 : size} draggable={false} />
    </span>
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

/** The מוצ׳ילה — the app's unit of reward. Same artwork as the mark. */
export type BackpackTone = "red" | "green" | "water" | "sand" | "deep";
export function Backpack({ size = 64, muted = false, className = "", title }: { size?: number; muted?: boolean; tone?: BackpackTone; className?: string; title?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={packSrc(size)}
      alt={title ?? ""}
      aria-hidden={title ? undefined : true}
      width={size}
      height={size}
      draggable={false}
      className={`inline-block shrink-0 select-none ${muted ? "opacity-40 grayscale" : ""} ${className}`}
    />
  );
}

// ---------------- Landscape illustration ----------------
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

const PALETTES: Record<string, { sky: string; sun: string; layers: string[] }> = {
  north: { sky: "#E3F1F0", sun: "#F4F0E6", layers: ["#C6E3F1", "#A7B78F", "#7E906A", "#56663F"] },
  center: { sky: "#E3F1F0", sun: "#F4F0E6", layers: ["#C6E3F1", "#F2D8A8", "#7E906A", "#253C40"] },
  desert: { sky: "#C6E3F1", sun: "#F4F0E6", layers: ["#F4F0E6", "#F0C98E", "#D88F55", "#B88157"] },
  dusk: { sky: "#CFE6E6", sun: "#F4F0E6", layers: ["#C6E3F1", "#7FB8BA", "#4E8486", "#253C40"] },
};

export function paletteForRegion(region: string | null | undefined): keyof typeof PALETTES {
  if (region === "deadsea" || region === "negev" || region === "arava") return "desert";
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
