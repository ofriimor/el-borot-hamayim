"use client";
import Link from "next/link";
import { useState } from "react";
import { formatKm } from "@/lib/geo";
import type { Plan } from "@/lib/guide/plan";
import { dayText } from "@/lib/guide/wishes";
import { hoursText } from "@/lib/trailFacts";

const FEW = 8;

/** A trip of several days: a line for each day, and where it ends for the night. */
export default function PlanCard({ p, today }: { p: Plan; today: string }) {
  const [all, setAll] = useState(false);
  const days = all || p.days.length <= FEW + 1 ? p.days : p.days.slice(0, FEW);
  return (
    <section className="mt-3 max-w-xl overflow-hidden rounded-[26px] bg-cream" aria-label={`תוכנית: ${p.name}`}>
      <header className="px-5 pb-1 pt-4">
        <h2 className="text-[1.45rem] leading-tight text-slate">{p.name}</h2>
        <p className="mt-0.5 text-[14px] text-mute">
          {p.days.length === 1 ? "יום אחד" : `${p.days.length} ימים`} · {p.km} ק״מ
        </p>
      </header>
      <ol>
        {days.map((d) => {
          const night = d.camps[0] ? `לינה: ${d.camps[0]}` : d.stays[0] ? `אין חניון מסומן. אירוח ליד: ${d.stays[0]}` : d.town ? `אין חניון מסומן. יישוב קרוב: ${d.town}` : p.id && d.n < p.days.length ? "אין חניון מסומן בקרבת מקום" : null;
          const water = p.id ? (d.water.length ? `מים: ${d.water.slice(0, 3).map((k) => (k < 0.3 ? "בהתחלה" : `ק״מ ${formatKm(k, 1)}`)).join(", ")}` : "אין ברז מסומן בדרך") : null;
          return (
            <li key={d.n} className="border-t border-slate/[.07] first:border-t-0">
              <Link href={d.href} className="flex gap-4 px-5 py-3.5 transition-colors hover:bg-white/60 active:bg-dune/40">
                <span className="w-5 shrink-0 text-center text-[1.45rem] leading-none text-olive-ink" aria-label={`יום ${d.n}`}>
                  {d.n}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-pretty text-[16px] font-semibold leading-snug text-ink">{d.title}</span>
                  <span className="mt-0.5 block text-[14px] text-mute">{[d.date && dayText(d.date, today), `${formatKm(d.km, 1)} ק״מ`, hoursText(d.min / 60), d.up != null && d.up >= 50 && `עלייה ${Math.round(d.up)} מ׳`].filter(Boolean).join(" · ")}</span>
                  {[...(p.id ? [] : d.see.slice(0, 2)), water, night, d.sky].filter(Boolean).map((x) => (
                    <span key={x as string} className="mt-1 block text-pretty text-[14px] leading-snug text-ink">
                      {x}
                    </span>
                  ))}
                  {d.stop && <span className="mt-1 block text-[14px] font-semibold text-danger">מזג אוויר מסוכן ביום הזה</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
      {days.length < p.days.length && (
        <button onClick={() => setAll(true)} className="min-h-[48px] w-full border-t border-slate/[.07] text-[15px] font-semibold text-slate">
          כל {p.days.length} הימים
        </button>
      )}
    </section>
  );
}
