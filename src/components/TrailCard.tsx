"use client";
import Link from "next/link";
import { useRef } from "react";
import { useOpenTrail } from "@/lib/openTrail";
import { trailGrade } from "@/lib/difficulty";
import { warmTone } from "@/lib/photoTone";
import { potentialPoints, scoreFor } from "@/lib/rewards";
import { hoursText, trailMinutes } from "@/lib/trailFacts";
import type { Trail } from "@/lib/types";
import { regionText, TrailArt } from "./bits";
import { Backpack } from "./brand";
import { DifficultyTag } from "./Difficulty";
import { HeartCount } from "./Heart";
import { kmText } from "./TrailRow";

/** The photo card used to browse trails: everything sits on the photo, over a soft melt, so cards stack tightly. */
export default function TrailCard({ t, p, completed, featured = false }: { t: Trail; p?: { done: number; total: number }; completed: Set<string>; featured?: boolean }) {
  const { open } = useOpenTrail();
  const photo = useRef<HTMLDivElement>(null);
  const km = kmText(t);
  const diff = trailGrade(t);
  const done = !!p && p.total > 0 && p.done === p.total;
  const reward = potentialPoints(t, completed);
  const hours = hoursText(t.segments.length > 1 ? t.segments.reduce((a, s) => a + scoreFor(s, t).hours, 0) : (trailMinutes(t) ?? 0) / 60);
  const pct = p && p.total ? p.done / p.total : 0;
  const meta = [km ? `${km} ק״מ` : null, hours ? `${hours}` : null].filter(Boolean).join(" · ");
  return (
    <li className={featured ? "snap-start shrink-0 w-[80vw] max-w-[330px] lg:w-auto lg:max-w-none" : ""}>
      <Link
        href={`/trails/${t.id}`}
        className="group block"
        onPointerDown={() => t.photo && warmTone(t.photo.small ?? t.photo.url)}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          open(t.id, photo.current);
        }}
      >
        <div ref={photo} data-trail-card={featured ? undefined : t.id} className="relative overflow-hidden rounded-[26px]">
          <TrailArt t={t} className={`${featured ? "aspect-[4/5]" : "aspect-[4/3]"} w-full transition-transform duration-500 group-active:scale-[.98]`} rounded="rounded-[26px]" blaze={false} />
          <div className="absolute inset-0 overflow-hidden rounded-[26px]">
          <div className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(to bottom, rgba(20,32,34,.22) 0%, rgba(20,32,34,0) 22%, rgba(20,32,34,0) 42%, rgba(20,32,34,.45) 68%, rgba(20,32,34,.82) 100%)" }} />
          {done ? (
            <span className="absolute top-3 right-3 rounded-full bg-olive px-3 py-1 text-[12px] font-semibold text-white shadow">הושלם</span>
          ) : reward > 0 ? (
            <span className="absolute top-3 right-3 flex items-center gap-1 rounded-full bg-white/85 ps-1.5 pe-2.5 py-1 text-slate backdrop-blur">
              <Backpack size={18} />
              <span className="num signed text-[13px]">+{reward.toLocaleString("he-IL")}</span>
            </span>
          ) : null}
          <span className="absolute top-3.5 left-3.5 drop-shadow">
            <HeartCount trailId={t.id} light />
          </span>
          <div className="absolute inset-x-4 bottom-3.5 text-white">
            <h3 className={`${featured ? "text-[1.4rem]" : "text-[1.3rem]"} leading-tight line-clamp-2 drop-shadow-[0_1px_8px_rgba(0,0,0,.35)]`}>{t.nameHe}</h3>
            <p className="mt-1 text-[13px] font-medium text-white/85 truncate">{[regionText(t), meta, t.segments.length > 1 ? `${t.segments.length} מקטעים` : null].filter(Boolean).join(" · ")}</p>
            {diff && (
              <p className="mt-1.5 text-[13px] font-semibold text-white">
                <DifficultyTag grade={diff} light />
              </p>
            )}
            {pct > 0 && !done && (
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/30">
                <div className="h-full rounded-full bg-olive" style={{ width: `${pct * 100}%` }} />
              </div>
            )}
          </div>
          </div>
        </div>
      </Link>
    </li>
  );
}
