import { formatKm } from "@/lib/geo";
import { MARKS, nameOf } from "@/lib/marks";
import type { FlowPart, MarkKey, Marking } from "@/lib/types";

/** One Israeli trail blaze: white – colour – white stripes, as painted on rock. */
export function BlazeTile({ m, size = 36 }: { m: Marking; size?: number }) {
  const [a, b, c] = [m.s[0], m.s[1] ?? m.s[0], m.s[2] ?? m.s[0]];
  return (
    <svg viewBox="0 0 30 36" width={(size * 30) / 36} height={size} role="img" aria-label={`סימון ${m.he}`} className="shrink-0">
      <rect x="0.75" y="0.75" width="28.5" height="34.5" rx="4" fill={a} stroke="rgba(41,62,67,.25)" strokeWidth="1.5" />
      <rect x="0.75" y="12" width="28.5" height="12" fill={b} />
      <path d="M0.75 24 H29.25 V31.25 a4 4 0 0 1 -4 4 H4.75 a4 4 0 0 1 -4 -4Z" fill={c} />
      <rect x="0.75" y="0.75" width="28.5" height="34.5" rx="4" fill="none" stroke="rgba(41,62,67,.25)" strokeWidth="1.5" />
    </svg>
  );
}

/** A stretch with no painted marks: an empty dashed tile. */
export function MarkTile({ m, size = 30 }: { m: MarkKey; size?: number }) {
  if (m) return <BlazeTile m={MARKS[m]} size={size} />;
  return (
    <svg viewBox="0 0 30 36" width={(size * 30) / 36} height={size} aria-hidden="true" className="shrink-0">
      <rect x="1.5" y="1.5" width="27" height="33" rx="4" fill="none" stroke="#64787A" strokeWidth="1.8" strokeDasharray="4 3.4" />
    </svg>
  );
}

/** The markings to follow, in walking order, read right to left with an arrow between them. */
export default function TrailMarkingFlow({ flow }: { flow: FlowPart[] }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-3" aria-label="הסימונים לפי סדר ההליכה">
      {flow.map(([m, km], i) => (
        <li key={i} className="flex items-center gap-1.5">
          {i > 0 && (
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-slate/45" aria-hidden="true">
              <path d="M19 12H5m6-6-6 6 6 6" />
            </svg>
          )}
          <span className="flex items-center gap-2 rounded-2xl bg-white py-1.5 pe-3 ps-2">
            <MarkTile m={m} />
            <span className="leading-tight">
              <span className="block text-[14.5px] font-semibold text-slate">{m ? nameOf(m) : "בלי סימון"}</span>
              <span className="block text-[12.5px] text-mute">
                <span className="num">{formatKm(km)}</span> ק״מ
              </span>
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}
