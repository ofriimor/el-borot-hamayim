"use client";
import Link from "next/link";
import { useRef } from "react";
import { trailGrade } from "@/lib/difficulty";
import type { Card } from "@/lib/guide/chat";
import { useOpenTrail } from "@/lib/openTrail";
import { hoursText, trailMinutes } from "@/lib/trailFacts";
import type { Trail } from "@/lib/types";
import { regionText, TrailArt } from "../bits";
import { DifficultyTag } from "../Difficulty";
import { kmText } from "../TrailRow";

/** A suggested route: its photo, and under it only the facts that made it fit. */
export default function MatchCard({ t, c, className = "" }: { t: Trail; c: Card; className?: string }) {
  const { open } = useOpenTrail();
  const photo = useRef<HTMLDivElement>(null);
  const km = kmText(t);
  const min = trailMinutes(t);
  const hours = min ? hoursText(min / 60) : null;
  const grade = trailGrade(t);
  return (
    <li className={`min-w-0 ${className}`}>
      <Link
        href={`/trails/${t.id}`}
        className="group flex h-full flex-col overflow-hidden rounded-[26px] bg-cream"
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          open(t.id, photo.current);
        }}
      >
        <div ref={photo} className="relative overflow-hidden rounded-[26px]">
          <TrailArt t={t} className="aspect-[4/3] w-full" rounded="rounded-[26px]" blaze={false} />
          <div className="absolute inset-0 overflow-hidden rounded-[26px]">
            <div className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(to bottom, rgba(20,32,34,0) 42%, rgba(20,32,34,.45) 68%, rgba(20,32,34,.82) 100%)" }} />
            <div className="absolute inset-x-4 bottom-3.5 text-white">
              <h2 className="line-clamp-2 text-[1.35rem] leading-tight drop-shadow-[0_1px_8px_rgba(0,0,0,.35)]">{t.nameHe}</h2>
              <p className="mt-1 truncate text-[13px] font-medium text-white/85">{[regionText(t), km && `${km} ק״מ`, hours].filter(Boolean).join(" · ")}</p>
              {grade && (
                <p className="mt-1.5 text-[13px] font-semibold">
                  <DifficultyTag grade={grade} light />
                </p>
              )}
            </div>
          </div>
        </div>
        <ul className="grid gap-2 px-4 pb-4 pt-3.5 text-[15px] leading-snug text-ink">
          {c.drive && <Fact d="M4 16v-3.5l2-5A2 2 0 0 1 7.9 6h8.2A2 2 0 0 1 18 7.5l2 5V16M4 16h16M4 16v2.5M20 16v2.5M5.5 12h13">{c.drive}</Fact>}
          {c.sky && <Fact d="M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9ZM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4">{c.sky}</Fact>}
          {c.why.map((x) => (
            <Fact key={x} d="m5 12.5 4.5 4.5L19 7.5">
              {x}
            </Fact>
          ))}
          {c.hot && <Fact d="M12 4 3 19.5h18L12 4ZM12 10v4.5M12 17v.1">צפוי חום. צאו מוקדם וקחו הרבה מים.</Fact>}
          {c.note && <Fact d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 11v5M12 8v.1">{c.note}</Fact>}
        </ul>
      </Link>
    </li>
  );
}

function Fact({ d, children }: { d: string; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0 text-olive-ink" aria-hidden="true">
        <path d={d} />
      </svg>
      <span className="min-w-0">{children}</span>
    </li>
  );
}
