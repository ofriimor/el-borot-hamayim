"use client";
import { Backpack } from "./brand";

const STEPS = [100, 250, 500, 1000, 2500, 5000, 10000, 25000];

/** The next backpack milestone above the current total. */
export function nextBackpackStep(total: number) {
  const next = STEPS.find((s) => s > total) ?? Math.ceil((total + 1) / 10000) * 10000;
  const prev = [...STEPS].reverse().find((s) => s <= total) ?? 0;
  return { prev, next, pct: (total - prev) / Math.max(1, next - prev) };
}

/**
 * The passport centrepiece: the backpack total inside a ring that fills toward the
 * next milestone. Outer ticks mark the regions explored (one per region, filled when visited).
 */
export default function ProgressRing({ total, regions }: { total: number; regions: { key: string; on: boolean; color: string }[] }) {
  const { next, pct } = nextBackpackStep(total);
  const R = 92,
    C = 2 * Math.PI * R;
  return (
    <div className="relative mx-auto h-[248px] w-[248px]">
      <svg viewBox="0 0 248 248" className="absolute inset-0" aria-hidden="true">
        <circle cx="124" cy="124" r={R} fill="none" stroke="rgba(250,248,244,.14)" strokeWidth="14" />
        <circle
          cx="124"
          cy="124"
          r={R}
          fill="none"
          stroke="#9BD5D4"
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={`${C * Math.max(0.015, pct)} ${C}`}
          transform="rotate(-90 124 124)"
          style={{ transition: "stroke-dasharray 1s cubic-bezier(.22,1,.36,1)" }}
        />
        {regions.map((r, i) => {
          const a = (-90 + (360 / regions.length) * i + 360 / regions.length / 2) * (Math.PI / 180);
          return <circle key={r.key} cx={124 + 116 * Math.cos(a)} cy={124 + 116 * Math.sin(a)} r="5" fill={r.on ? r.color : "rgba(250,248,244,.18)"} />;
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <Backpack size={54} />
        <div className="num mt-1 text-[2.9rem] leading-none text-paper">{total.toLocaleString("he-IL")}</div>
        <div className="mt-1 text-[13px] font-bold text-paper/70">מוצ׳ילות</div>
        <div className="mt-1.5 text-[12px] text-spring">
          עוד <span className="num">{(next - total).toLocaleString("he-IL")}</span> עד {next.toLocaleString("he-IL")}
        </div>
      </div>
    </div>
  );
}
