import Link from "next/link";

/** Naomi, leaning out of her round window. `look`: now and then; `think`: while she works on an answer. */
export function NaomiFace({ size, mood = "still" }: { size: number; mood?: "still" | "look" | "think" }) {
  return (
    <span className={`naomi ${mood === "look" ? "naomi-live" : mood === "think" ? "naomi-think" : ""}`} style={{ "--s": `${size}px` } as React.CSSProperties} aria-hidden="true">
      <i />
      <span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/naomi.webp" alt="" width={320} height={320} draggable={false} />
      </span>
    </span>
  );
}

/** The way into the chat. */
export default function NaomiButton({ className = "", label }: { className?: string; label?: string }) {
  return (
    <Link href="/naomi" aria-label={label ? undefined : "שיחה עם נעמי, עוזרת הטיולים"} className={`relative inline-flex shrink-0 items-center gap-3 rounded-full transition-transform active:scale-95 ${className}`}>
      {label && <span className="text-[15px] font-semibold text-slate">{label}</span>}
      <span className="relative block">
        <NaomiFace size={label ? 42 : 48} mood="look" />
        <span className="naomi-hint" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </span>
    </Link>
  );
}
