import { REGION_TONE } from "@/lib/regions";
import type { Region, Trail } from "@/lib/types";

/** Israel drawn only from the trails themselves, one dot per route. Pass `walked` for your own routes, or
 *  `regions` when only the regions are known (a friend's passport). */
export default function CountryDots({ trails, walked, regions, className = "" }: { trails: Trail[]; walked?: Set<string>; regions?: Set<Region>; className?: string }) {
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
  return (
    <svg viewBox="0 0 100 280" className={`h-[300px] w-[108px] shrink-0 ${className}`} aria-label="מפת המסלולים" role="img">
      {pts
        .filter((x) => !walked?.has(x.t.id))
        .map(({ t, a }) => {
          const on = !!t.region && !!regions?.has(t.region);
          return <circle key={t.id} cx={X(a[0])} cy={Y(a[1])} r={on ? 2.6 : 1.9} fill={on ? REGION_TONE[t.region!].bg : "#C6E3F1"} fillOpacity={on ? 1 : 0.28} />;
        })}
      {pts
        .filter((x) => walked?.has(x.t.id))
        .map(({ t, a }) => (
          <circle key={t.id} cx={X(a[0])} cy={Y(a[1])} r="4.2" fill="#7E906A" stroke="#F4F0E6" strokeWidth="1.6" />
        ))}
    </svg>
  );
}
