"use client";
import { useState } from "react";
import { heartsAvailable, toggleHeart, useHearts } from "@/lib/hearts";

const PATH = "M12 20.5s-7.5-4.6-9.4-9.3C1.3 8 3.2 4.5 6.7 4.5c2.1 0 3.6 1.2 5.3 3.2 1.7-2 3.2-3.2 5.3-3.2 3.5 0 5.4 3.5 4.1 6.7-1.9 4.7-9.4 9.3-9.4 9.3Z";

export function HeartIcon({ filled, size = 20, className = "" }: { filled: boolean; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={className}>
      <path d={PATH} fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

/** Heart toggle with the route's total. Only the number is public; nobody sees who hearted. */
export function HeartButton({ trailId, className = "" }: { trailId: string; className?: string }) {
  const { counts, mine } = useHearts();
  const [pulse, setPulse] = useState(0);
  if (!heartsAvailable()) return null;
  const on = mine.has(trailId);
  const n = counts.get(trailId) ?? 0;
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? "הסרת לב" : "לב למסלול"}
      onClick={() => {
        toggleHeart(trailId);
        setPulse((x) => x + 1);
      }}
      className={`btn min-h-[52px] gap-1.5 px-5 transition-colors ${on ? "bg-blush text-red" : "bg-white text-slate"} ${className}`}
    >
      <span key={pulse} className={pulse ? "pop" : ""}>
        <HeartIcon filled={on} size={22} />
      </span>
      {n > 0 && <span className="num text-[15px]">{n.toLocaleString("he-IL")}</span>}
    </button>
  );
}

/** Read-only total for lists and cards — nothing at all when no one has hearted the route. */
export function HeartCount({ trailId, light = false }: { trailId: string; light?: boolean }) {
  const { counts } = useHearts();
  const n = counts.get(trailId) ?? 0;
  if (!n) return null;
  return (
    <span className={`inline-flex items-center gap-1 ${light ? "text-white" : "text-red"}`}>
      <HeartIcon filled size={14} />
      <span className="num text-[12.5px]">{n.toLocaleString("he-IL")}</span>
    </span>
  );
}
