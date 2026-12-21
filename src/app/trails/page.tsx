"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import FilterBar from "@/components/FilterBar";
import TrailRow, { difficultyOf, kmText } from "@/components/TrailRow";
import { BackpackCount, EmptyState, RouteGlyph, TrailArt } from "@/components/bits";
import { Backpack } from "@/components/brand";
import { REGION_LABEL, useProgress, useTrailData } from "@/lib/data";
import { applyFilters, EMPTY_FILTERS, isDayRoute, TABS, tabFilter, trailKm, type Filters, type Tab } from "@/lib/filters";
import { REGION_ORDER, REGION_TONE } from "@/lib/regions";
import { potentialPoints } from "@/lib/rewards";
import { useAppState } from "@/lib/store";
import type { Region, Trail } from "@/lib/types";

const PAGE = 40;

export default function TrailsPage() {
  const { data, error, loading } = useTrailData();
  const { activities } = useAppState();
  const trails = useMemo(() => data?.trails ?? [], [data]);
  const progress = useProgress(trails, activities);
  const [f, setF] = useState<Filters>(EMPTY_FILTERS);
  const [tab, setTab] = useState<Tab>("all");
  const [shown, setShown] = useState(PAGE);
  const regions = useMemo(() => [...new Set(trails.map((t) => t.region).filter(Boolean))] as Region[], [trails]);
  const browsing = tab === "all" && !f.q && !f.region && !f.difficulty && !f.dist && !f.type && !f.season;

  const list = useMemo(() => {
    const l = tabFilter(applyFilters(trails, f, progress), tab, progress);
    return l.sort(
      (a, b) =>
        Number(isDayRoute(b)) - Number(isDayRoute(a)) ||
        Number(!!b.photo) - Number(!!a.photo) ||
        Number(trailKm(b) != null) - Number(trailKm(a) != null) ||
        a.nameHe.localeCompare(b.nameHe, "he"),
    );
  }, [trails, f, tab, progress]);

  const long = useMemo(() => trails.filter((t) => !isDayRoute(t)).sort((a, b) => Number(!!b.photo) - Number(!!a.photo) || (trailKm(b) ?? 0) - (trailKm(a) ?? 0)), [trails]);
  const byRegion = useMemo(() => {
    const m = new Map<Region, Trail[]>();
    for (const t of trails) if (isDayRoute(t) && t.region && trailKm(t) != null) m.set(t.region, [...(m.get(t.region) ?? []), t]);
    return REGION_ORDER.filter((r) => m.has(r)).map((r) => ({ r, items: m.get(r)!.sort((a, b) => Number(!!b.photo) - Number(!!a.photo) || (trailKm(a) ?? 0) - (trailKm(b) ?? 0)) }));
  }, [trails]);

  return (
    <div className="max-w-6xl mx-auto">
      <header className="px-[var(--page-x)] lg:px-8 pt-[calc(var(--safe-top)+1.25rem)] lg:pt-8 pb-4 flex items-center justify-between gap-3">
        <h1 className="text-[2.4rem] leading-none text-slate">השבילים</h1>
        <BackpackCount points={progress.totalPoints} />
      </header>

      <div className="px-[var(--page-x)] lg:px-8">
        <FilterBar value={f} onChange={(v) => (setF(v), setShown(PAGE))} regions={regions} resultCount={list.length} />
      </div>
      <div role="tablist" aria-label="סוג תצוגה" className="mt-3 flex gap-2 overflow-x-auto scroll-x px-[var(--page-x)] lg:px-8 pb-1">
        {TABS.map((t) => (
          <button key={t.v} role="tab" aria-selected={tab === t.v} className="chip shrink-0 min-h-[40px]" onClick={() => (setTab(t.v), setShown(PAGE))}>
            {t.l}
          </button>
        ))}
      </div>

      {loading && (
        <ul className="px-[var(--page-x)] mt-6 grid gap-3" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="skeleton h-[80px] rounded-[18px]" />
          ))}
        </ul>
      )}
      {error && <p className="px-[var(--page-x)] py-10 text-danger">טעינת השבילים נכשלה.</p>}

      {data && browsing ? (
        <>
          {/* Long-distance trails: the big journeys, on Deep Water */}
          <section className="mt-6 bg-slate py-6" aria-labelledby="long-h">
            <div className="flex items-baseline justify-between px-[var(--page-x)] lg:px-8">
              <h2 id="long-h" className="text-[1.6rem] text-paper">
                שבילים ארוכים
              </h2>
              <button className="text-[14px] font-bold text-spring min-h-[44px]" onClick={() => setTab("long")}>
                הכל ({long.length})
              </button>
            </div>
            <ul className="mt-3 flex gap-3 overflow-x-auto scroll-x px-[var(--page-x)] lg:px-8 pb-1 snap-x snap-mandatory scroll-px-[var(--page-x)]">
              {long.slice(0, 10).map((t) => (
                <JourneyCard key={t.id} t={t} p={progress.byTrail.get(t.id)} reward={potentialPoints(t, progress.completedSegments)} />
              ))}
            </ul>
          </section>

          {/* Day routes, collected by region, each with its own colour */}
          {byRegion.map(({ r, items }) => (
            <section key={r} className="mt-8" aria-labelledby={`r-${r}`}>
              <div className="px-[var(--page-x)] lg:px-8 flex items-center justify-between gap-3">
                <h2 id={`r-${r}`} className="flex items-center gap-2.5 text-[1.35rem] text-slate">
                  <span className="h-6 w-1.5 rounded-full" style={{ background: REGION_TONE[r].bg }} aria-hidden="true" />
                  {REGION_LABEL[r]}
                </h2>
                <button className="text-[14px] font-bold text-red-ink min-h-[44px]" onClick={() => (setF({ ...EMPTY_FILTERS, region: r }), setTab("day"))}>
                  הכל ({items.length})
                </button>
              </div>
              <ul className="mt-2 grid lg:grid-cols-2 lg:gap-x-6 px-[calc(var(--page-x)-0.5rem)] lg:px-6">
                {items.slice(0, 4).map((t) => (
                  <TrailRow key={t.id} t={t} p={progress.byTrail.get(t.id)} completed={progress.completedSegments} href={`/trails/${t.id}`} />
                ))}
              </ul>
            </section>
          ))}
        </>
      ) : (
        data && (
          <section className="mt-5 px-[var(--page-x)] lg:px-8">
            <p className="text-[13px] font-bold text-mute" aria-live="polite">
              <span className="num">{list.length.toLocaleString("he-IL")}</span> מסלולים
            </p>
            {!list.length ? (
              <EmptyState title="לא נמצאו מסלולים" body="נסו מילה אחרת או נקו את הסינון." />
            ) : (
              <ul className="mt-2 grid lg:grid-cols-2 lg:gap-x-6 -mx-2">
                {list.slice(0, shown).map((t) => (
                  <TrailRow key={t.id} t={t} p={progress.byTrail.get(t.id)} completed={progress.completedSegments} href={`/trails/${t.id}`} />
                ))}
              </ul>
            )}
            {shown < list.length && (
              <button className="btn btn-quiet bg-white w-full mt-4 min-h-[48px]" onClick={() => setShown((n) => n + PAGE * 2)}>
                עוד מסלולים
              </button>
            )}
          </section>
        )
      )}
    </div>
  );
}

/** A long trail as a tall card: real photo when verified, otherwise its own outline on its region's colour. */
function JourneyCard({ t, p, reward }: { t: Trail; p?: { done: number; total: number }; reward: number }) {
  const km = kmText(t);
  const diff = difficultyOf(t);
  const pct = p && p.total ? Math.round((p.done / p.total) * 100) : 0;
  const tone = REGION_TONE[t.region ?? "national"];
  const outline = t.lines.length ? t.lines : t.shape ?? [];
  return (
    <li className="snap-start shrink-0 w-[68vw] max-w-[270px]">
      <Link href={`/trails/${t.id}`} className="group relative block aspect-[4/5] overflow-hidden rounded-[22px]" style={{ background: tone.bg }}>
        {t.photo ? (
          <TrailArt t={t} className="absolute inset-0 transition-transform duration-700 group-hover:scale-[1.04]" sizes="270px" />
        ) : outline.length ? (
          <div className="absolute inset-x-6 top-6 bottom-[42%]" aria-hidden="true">
            <RouteGlyph lines={outline} stroke={tone.fg} className="h-full w-full opacity-90" />
          </div>
        ) : null}
        <div className="absolute inset-0" style={{ background: t.photo ? "linear-gradient(180deg, rgba(0,0,0,0) 40%, rgba(20,26,29,.8) 100%)" : "linear-gradient(180deg, rgba(0,0,0,0) 50%, rgba(20,26,29,.35) 100%)" }} />
        <div className="absolute inset-x-0 bottom-0 p-4 text-white">
          <h3 className="text-[1.35rem] leading-tight line-clamp-2">{t.nameHe}</h3>
          <p className="mt-1 text-[12.5px] font-bold text-white/85">{[km ? `${km} ק״מ` : null, diff, t.segments.length > 1 ? `${t.segments.length} מקטעים` : null].filter(Boolean).join(" · ")}</p>
          <div className="mt-2.5 flex items-center justify-between gap-2">
            {pct > 0 ? (
              <div className="flex-1 h-1.5 rounded-full bg-white/25 overflow-hidden">
                <div className="h-full rounded-full bg-white" style={{ width: `${pct}%` }} />
              </div>
            ) : (
              <span />
            )}
            {reward > 0 && (
              <span className="flex items-center gap-1 rounded-full bg-white/90 ps-2.5 pe-1.5 py-0.5 text-slate">
                <span className="num signed text-[13px]">+{reward.toLocaleString("he-IL")}</span>
                <Backpack size={20} />
              </span>
            )}
          </div>
        </div>
      </Link>
    </li>
  );
}
