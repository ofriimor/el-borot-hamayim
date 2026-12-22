"use client";
import Link from "next/link";
import { useState } from "react";
import { heDate } from "@/lib/shareCard";
import type { Stamp as StampInfo } from "@/lib/stamps";
import Stamp, { tiltOf } from "./Stamp";

const FIRST = 6;

/** The inside of the passport: a stamp for every route walked, on security paper. */
export default function StampPage({ stamps, className = "" }: { stamps: StampInfo[]; className?: string }) {
  const [all, setAll] = useState(false);
  const shown = all ? stamps : stamps.slice(0, FIRST);
  return (
    <section className={className} aria-labelledby="st-h">
      <h2 id="st-h" className="text-[1.45rem] text-slate">
        החותמות שלי
      </h2>
      <div className="passport-paper mt-3 rounded-[28px] px-3 py-4 shadow-[0_18px_34px_-26px_rgba(37,60,64,.75)] sm:px-6">
        <ul className="grid grid-cols-2 gap-x-1 gap-y-2 sm:grid-cols-3 lg:grid-cols-6">
          {shown.map((s) => (
            <li key={s.id}>
              <Link href={`/trails/${s.id}`} aria-label={`${s.name}, ${heDate(s.date)}${s.part ? `, ${s.part}` : ""}`} className="stamp-link block rounded-[24px]" style={{ rotate: `${tiltOf(s.id)}deg` }}>
                <Stamp s={s} size="100%" />
              </Link>
            </li>
          ))}
          {/* An empty place always waits for the next one. */}
          {(all || stamps.length < FIRST) && (
            <li>
              <Link href="/trails" className="grid aspect-square place-items-center rounded-[24px] p-[7%]">
                <span className="grid h-full w-full place-content-center rounded-full border-2 border-dashed border-slate/25 px-4 text-center text-[14.5px] font-semibold leading-snug text-mute">{stamps.length ? "החותמת הבאה" : "כאן תהיה החותמת הראשונה"}</span>
              </Link>
            </li>
          )}
        </ul>
        {stamps.length > FIRST && (
          <button className="mt-1 min-h-[46px] w-full text-[14.5px] font-bold text-red-ink" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? "פחות חותמות" : `לכל ${stamps.length} החותמות`}
          </button>
        )}
      </div>
    </section>
  );
}
