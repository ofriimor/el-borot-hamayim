import type { Achievement } from "@/lib/achievements";

/** Each achievement is a round medal built from its number — no clip-art. Earned: a solid disc in a palette
 *  colour with a fine inner ring. Not yet: a cream disc with a progress ring in that colour. */
const LOOK: Record<string, { c: string; mark: string; unit: string }> = {
  first: { c: "#D34C5B", mark: "1", unit: "טיול" },
  routes5: { c: "#253C40", mark: "5", unit: "מסלולים" },
  km50: { c: "#7E906A", mark: "50", unit: "ק״מ" },
  trail1: { c: "#B88157", mark: "1", unit: "שביל ארוך" },
  regions3: { c: "#4E8486", mark: "3", unit: "אזורים" },
  p1000: { c: "#A93947", mark: "1K", unit: "מוצ׳ילות" },
};

export default function Badge({ a, size = 84 }: { a: Achievement; size?: number }) {
  const look = LOOK[a.id] ?? LOOK.first;
  const r = 46;
  const c = 2 * Math.PI * r;
  const id = `bd-${a.id}`;
  const on = a.earned;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className={on ? "drop-shadow-[0_8px_14px_rgba(37,60,64,.25)]" : ""}>
      <defs>
        <radialGradient id={id} cx="35%" cy="28%" r="80%">
          <stop offset="0" stopColor="#fff" stopOpacity=".28" />
          <stop offset=".55" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {on ? (
        <>
          <circle cx="50" cy="50" r="48" fill={look.c} />
          <circle cx="50" cy="50" r="48" fill={`url(#${id})`} />
          <circle cx="50" cy="50" r="41" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="1" />
        </>
      ) : (
        <>
          <circle cx="50" cy="50" r="48" fill="#F4F0E6" />
          <circle cx="50" cy="50" r={r} fill="none" stroke="#E6DFCF" strokeWidth="3.5" />
          {a.progress > 0 && <circle cx="50" cy="50" r={r} fill="none" stroke={look.c} strokeWidth="3.5" strokeLinecap="round" strokeDasharray={`${c * a.progress} ${c}`} transform="rotate(-90 50 50)" />}
        </>
      )}
      <text x="50" y="55" textAnchor="middle" fontFamily="Borot, Rubik, system-ui" fontWeight="700" fontSize={look.mark.length > 1 ? 32 : 38} fill={on ? "#fff" : "#253C40"} fillOpacity={on ? 1 : 0.28} style={{ fontFeatureSettings: '"tnum"' }}>
        {look.mark}
      </text>
      <text x="50" y="72" textAnchor="middle" fontFamily="Borot, Rubik, system-ui" fontWeight="600" fontSize="9.5" fill={on ? "#fff" : "#253C40"} fillOpacity={on ? 0.85 : 0.3} direction="rtl">
        {look.unit}
      </text>
    </svg>
  );
}
