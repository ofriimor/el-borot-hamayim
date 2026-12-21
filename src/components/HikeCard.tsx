"use client";
import Link from "next/link";
import { formatDuration, formatKm } from "@/lib/geo";
import type { ActivityLabel } from "@/lib/journal";
import type { Activity } from "@/lib/types";
import { TrailArt } from "./bits";
import { Backpack } from "./brand";
import PhotoThumb from "./PhotoThumb";

/** One hike in the journal: your own photo if there is one, otherwise the trail's, with the day it happened. */
export default function HikeCard({ a, label, km, points, big }: { a: Activity; label: ActivityLabel; km: number | null; points: number; big: boolean }) {
  const day = Number(a.date.slice(8));
  const weekday = new Date(`${a.date}T12:00`).toLocaleDateString("he-IL", { weekday: "short" });
  const facts = [km != null ? `${formatKm(km)} ק״מ` : null, a.durationMin ? formatDuration(a.durationMin) : null].filter(Boolean).join(" · ");
  return (
    <Link href={`/journal/${a.id}`} className="group relative block overflow-hidden rounded-[28px] bg-slate shadow-[0_16px_30px_-20px_rgba(37,60,64,.7)] transition-transform duration-300 active:scale-[.98]">
      <div className={`relative ${big ? "aspect-[5/4]" : "aspect-[2/1]"} w-full`}>
        {a.photoIds[0] ? (
          <PhotoThumb id={a.photoIds[0]} className="absolute inset-0 h-full w-full object-cover" />
        ) : label.trail ? (
          <TrailArt t={label.trail} className="absolute inset-0" blaze={false} sizes="(min-width:1024px) 700px, 100vw" tone={label.trail.photo ? undefined : { bg: "#253C40", fg: "#C6E3F1" }} />
        ) : null}
        <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, rgba(20,32,34,.12) 0%, rgba(20,32,34,0) 30%, rgba(20,32,34,.5) 66%, rgba(20,32,34,.86) 100%)" }} />
        <span className="absolute top-3 right-3 grid min-w-[52px] justify-items-center rounded-[18px] bg-cream px-2.5 pb-1.5 pt-2 text-slate">
          <span className="num text-[1.45rem] leading-none">{day}</span>
          <span className="mt-0.5 text-[11.5px] leading-tight text-mute">{weekday}</span>
        </span>
        {points > 0 && (
          <span className="absolute top-3 left-3 flex items-center gap-1 rounded-full bg-red py-1 pe-3 ps-1.5 text-white">
            <Backpack size={20} />
            <span className="num signed text-[14px]">+{points.toLocaleString("he-IL")}</span>
          </span>
        )}
        <div className="absolute inset-x-4 bottom-3.5 text-white">
          <h3 className={`${big ? "text-[1.6rem]" : "text-[1.25rem]"} leading-tight line-clamp-2`}>{label.title}</h3>
          {label.sub && <p className="mt-0.5 truncate text-[14px] font-semibold text-white/90">{label.sub}</p>}
          {facts && <p className="mt-0.5 text-[13.5px] text-white/85">{facts}</p>}
        </div>
      </div>
    </Link>
  );
}
