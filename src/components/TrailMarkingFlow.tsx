import type { Marking } from "@/lib/types";

/** One Israeli trail blaze: white – colour – white stripes, as painted on rock. */
export function BlazeTile({ m, size = 36 }: { m: Marking; size?: number }) {
  const [a, b, c] = [m.s[0], m.s[1] ?? m.s[0], m.s[2] ?? m.s[0]];
  return (
    <svg viewBox="0 0 30 36" width={(size * 30) / 36} height={size} role="img" aria-label={`סימון ${m.he}`}>
      <rect x="0.75" y="0.75" width="28.5" height="34.5" rx="4" fill={a} stroke="rgba(41,62,67,.25)" strokeWidth="1.5" />
      <rect x="0.75" y="12" width="28.5" height="12" fill={b} />
      <path d="M0.75 24 H29.25 V31.25 a4 4 0 0 1 -4 4 H4.75 a4 4 0 0 1 -4 -4Z" fill={c} />
      <rect x="0.75" y="0.75" width="28.5" height="34.5" rx="4" fill="none" stroke="rgba(41,62,67,.25)" strokeWidth="1.5" />
    </svg>
  );
}

/**
 * The order of trail markings along a route, read right-to-left.
 * Only verified sequences are shown; a single marking shows a single tile; with
 * nothing verified the component says so instead of guessing from geometry.
 */
export default function TrailMarkingFlow({ steps }: { steps: { m: Marking; km?: number | null }[] }) {
  if (!steps.length)
    return <p className="text-[14px] text-mute">פירוט סימון השבילים לאורך המסלול לא זמין.</p>;
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-3" aria-label="סדר הסימונים לאורך המסלול">
      {steps.map((s, i) => (
        <li key={i} className="flex items-center gap-2">
          {i > 0 && (
            <span aria-hidden="true" className="text-slate/40 text-lg">
              ←
            </span>
          )}
          <span className="flex items-center gap-2 rounded-2xl bg-white px-2.5 py-1.5 shadow-[inset_0_0_0_1px_rgba(41,62,67,.08)]">
            <BlazeTile m={s.m} size={30} />
            <span className="leading-tight">
              <span className="block text-[14px] font-bold text-slate">{s.m.he}</span>
              {s.km != null && (
                <span className="block text-[12px] text-mute">
                  <span className="num">{s.km}</span> ק״מ
                </span>
              )}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}
