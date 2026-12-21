"use client";
import Link from "next/link";
import { potentialPoints, scoreFor } from "@/lib/rewards";
import { hoursText } from "@/lib/trailFacts";
import type { Trail } from "@/lib/types";
import { regionText, TrailArt } from "./bits";
import { Backpack } from "./brand";
import { difficultyOf, kmText } from "./TrailRow";

/** The big photo card used to browse trails (AllTrails-like): photo first, then the few numbers that matter. */
export default function TrailCard({ t, p, completed, featured = false }: { t: Trail; p?: { done: number; total: number }; completed: Set<string>; featured?: boolean }) {
  const km = kmText(t);
  const diff = difficultyOf(t);
  const done = !!p && p.total > 0 && p.done === p.total;
  const reward = potentialPoints(t, completed);
  const hours = hoursText(t.segments.reduce((a, s) => a + scoreFor(s, t).hours, 0));
  const pct = p && p.total ? p.done / p.total : 0;
  const meta = [km ? `${km} ק״מ` : null, diff, hours ? `${hours}` : null].filter(Boolean).join(" · ");
  return (
    <li className={featured ? "snap-start shrink-0 w-[80vw] max-w-[330px]" : ""}>
      <Link href={`/trails/${t.id}`} className="group block">
        <div className="relative">
          <TrailArt t={t} className={`${featured ? "aspect-[4/5]" : "aspect-[16/10]"} w-full transition-transform duration-500 group-active:scale-[.98]`} rounded="rounded-[24px]" blaze={false} sizes={featured ? "330px" : "(min-width:1024px) 33vw, 100vw"} credit />
          {featured && <div className="pointer-events-none absolute inset-0 rounded-[24px] photo-fade" />}
          {done ? (
            <span className="absolute top-3 right-3 rounded-full bg-water px-3 py-1 text-[12px] font-semibold text-white shadow">הושלם ✓</span>
          ) : reward > 0 ? (
            <span className="glass absolute top-3 right-3 flex items-center gap-1 rounded-full ps-1.5 pe-2.5 py-1 text-slate">
              <Backpack size={18} />
              <span className="num signed text-[13px]">+{reward.toLocaleString("he-IL")}</span>
            </span>
          ) : null}
          {pct > 0 && !done && (
            <div className="absolute inset-x-4 bottom-3 h-1.5 overflow-hidden rounded-full bg-white/40">
              <div className="h-full rounded-full bg-white" style={{ width: `${pct * 100}%` }} />
            </div>
          )}
          {featured && (
            <div className={`absolute inset-x-4 ${pct > 0 && !done ? "bottom-7" : "bottom-4"} text-white`}>
              <h3 className="text-[1.4rem] leading-tight line-clamp-2 drop-shadow">{t.nameHe}</h3>
              <p className="mt-1 text-[13px] font-medium text-white/85">{[meta, t.segments.length > 1 ? `${t.segments.length} מקטעים` : null].filter(Boolean).join(" · ")}</p>
            </div>
          )}
        </div>
        {!featured && (
          <div className="px-1 pt-2.5">
            <h3 className="text-[1.1rem] font-semibold leading-snug text-slate line-clamp-1">{t.nameHe}</h3>
            <p className="mt-0.5 text-[13px] text-mute">{regionText(t)}</p>
            <p className="mt-0.5 text-[13.5px] text-ink">{meta}</p>
          </div>
        )}
      </Link>
    </li>
  );
}
