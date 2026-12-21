import type { Achievement } from "@/lib/achievements";

/** Each achievement is a round medal: its own tone and glyph when earned, a progress ring while it isn't. */
const LOOK: Record<string, { a: string; b: string; glyph: React.ReactNode }> = {
  first: { a: "#F27A7E", b: "#DF4E53", glyph: <path d="M9 19c1-4 0-7-2-9m8 9c-1-5 1-9 3-11M7 10a2 2 0 1 0 0-.01M17 6a2 2 0 1 0 0-.01" /> },
  routes5: { a: "#8CCBF2", b: "#5C9FCB", glyph: <path d="M4 18l5-9 3.5 5 2.5-3.5L20 18H4Zm11-11.5a1.8 1.8 0 1 0 0-.01" /> },
  km50: { a: "#A9BC86", b: "#7F915D", glyph: <path d="M5 17c3-1 4-5 7-5s4 4 7 5M5 9h3m3 0h2m3 0h3" /> },
  trail1: { a: "#D9A274", b: "#B88157", glyph: <path d="M6 20V5m0 0h10l-2 3.5 2 3.5H6" /> },
  regions3: { a: "#F2C98F", b: "#D99A4E", glyph: <path d="M12 21s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10Zm0-8a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" /> },
  p1000: { a: "#2B4A5E", b: "#0B2230", glyph: <path d="M8 8V6.5a4 4 0 0 1 8 0V8M6.5 8h11a1.5 1.5 0 0 1 1.5 1.5V18a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V9.5A1.5 1.5 0 0 1 6.5 8Zm3 6h5" /> },
};

export default function Badge({ a, size = 84 }: { a: Achievement; size?: number }) {
  const look = LOOK[a.id] ?? LOOK.first;
  const r = 46;
  const c = 2 * Math.PI * r;
  const id = `bd-${a.id}`;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className={a.earned ? "drop-shadow-[0_6px_10px_rgba(46,36,29,.22)]" : ""}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={look.a} />
          <stop offset="1" stopColor={look.b} />
        </linearGradient>
      </defs>
      {a.earned ? (
        <>
          <circle cx="50" cy="50" r="48" fill="#fff" />
          <circle cx="50" cy="50" r="43" fill={`url(#${id})`} />
          <circle cx="50" cy="50" r="36" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="1.5" strokeDasharray="2.5 3.5" />
          <path d="M18 38a34 34 0 0 1 40-24" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="5" strokeLinecap="round" />
          <g transform="translate(26 26) scale(2)" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            {look.glyph}
          </g>
        </>
      ) : (
        <>
          <circle cx="50" cy="50" r="43" fill="#D7EDFB" />
          <circle cx="50" cy="50" r={r} fill="none" stroke="#C3E2F6" strokeWidth="4" />
          {a.progress > 0 && <circle cx="50" cy="50" r={r} fill="none" stroke={look.b} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${c * a.progress} ${c}`} transform="rotate(-90 50 50)" />}
          <g transform="translate(26 26) scale(2)" fill="none" stroke="#93ABBA" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            {look.glyph}
          </g>
        </>
      )}
    </svg>
  );
}
