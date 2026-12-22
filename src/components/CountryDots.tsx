import { REGION_TONE } from "@/lib/regions";
import type { Region, Trail } from "@/lib/types";

/** Israel drawn only from the trails themselves, one dot per route. Pass `walked` for your own routes (and
 *  `segments`, so that a long trail lights up exactly where it was walked), or
 *  `regions` when only the regions are known (a friend's passport). */
export default function CountryDots({ trails, walked, segments, regions, className = "" }: { trails: Trail[]; walked?: Set<string>; segments?: Set<string>; regions?: Set<Region>; className?: string }) {
  const lon0 = 34.2,
    lat1 = 33.38,
    k = Math.cos((31.5 * Math.PI) / 180),
    sc = 92 / (1.78 * k); // a true-proportion projection that fits the 100×280 frame
  const pts = trails
    .filter((t) => t.region !== "national")
    .map((t) => ({ t, a: t.start ?? t.center ?? null }))
    .filter((x): x is { t: Trail; a: [number, number] } => !!x.a);
  const X = (lon: number) => 4 + (lon - lon0) * k * sc;
  const Y = (lat: number) => 10 + (lat1 - lat) * sc;
  // A long trail is drawn where it was walked. A few points per kilometre are more than this size can show.
  const paths = segments
    ? trails.flatMap((t) => (t.segments.length > 1 ? t.segments.filter((s) => segments.has(s.id)).flatMap((s) => s.lines) : [])).map((l) =>
        l
          .filter((_, i) => i % 6 === 0 || i === l.length - 1)
          .map(([x, y], i) => `${i ? "L" : "M"}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`)
          .join(""),
      )
    : [];
  const path = paths.join("");
  return (
    <svg viewBox="0 0 100 280" className={`h-[300px] w-[108px] shrink-0 ${className}`} aria-label="מפת המסלולים" role="img">
      {pts
        .filter((x) => !walked?.has(x.t.id))
        .map(({ t, a }) => {
          const on = !!t.region && !!regions?.has(t.region);
          return <circle key={t.id} cx={X(a[0])} cy={Y(a[1])} r={on ? 2.6 : 1.9} fill={on ? REGION_TONE[t.region!].bg : "#C6E3F1"} fillOpacity={on ? 1 : 0.28} />;
        })}
      {path && (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={path} stroke="#F4F0E6" strokeWidth="4.6" />
          <path d={path} stroke="#7E906A" strokeWidth="2.6" />
        </g>
      )}
      {pts
        .filter((x) => walked?.has(x.t.id))
        .map(({ t, a }) => (
          <circle key={t.id} cx={X(a[0])} cy={Y(a[1])} r="4.2" fill="#7E906A" stroke="#F4F0E6" strokeWidth="1.6" />
        ))}
    </svg>
  );
}
