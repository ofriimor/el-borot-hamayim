"use client";
import { useMemo, useState } from "react";
import FilterBar from "@/components/FilterBar";
import TrailCard from "@/components/TrailCard";
import { BackpackCount, EmptyState } from "@/components/bits";
import { REGION_LABEL, useProgress, useTrailData } from "@/lib/data";
import { applyFilters, EMPTY_FILTERS, isDayRoute, TABS, tabFilter, trailKm, type Filters, type Tab } from "@/lib/filters";
import { REGION_ORDER } from "@/lib/regions";
import { useAppState } from "@/lib/store";
import type { Region } from "@/lib/types";

const PAGE = 24;

export default function TrailsPage() {
  const { data, error, loading } = useTrailData();
  const { activities } = useAppState();
  const trails = useMemo(() => data?.trails ?? [], [data]);
  const progress = useProgress(trails, activities);
  const [f, setF] = useState<Filters>(EMPTY_FILTERS);
  const [tab, setTab] = useState<Tab>("day");
  const [shown, setShown] = useState(PAGE);
  const regions = useMemo(() => REGION_ORDER.filter((r) => trails.some((t) => t.region === r && isDayRoute(t))), [trails]);

  const list = useMemo(() => {
    const l = tabFilter(applyFilters(trails, f, progress), tab, progress);
    return l.sort(
      (a, b) =>
        Number(!!b.photo) - Number(!!a.photo) ||
        Number(trailKm(b) != null) - Number(trailKm(a) != null) ||
        (tab === "long" ? (trailKm(b) ?? 0) - (trailKm(a) ?? 0) : Math.abs((trailKm(a) ?? 99) - 9) - Math.abs((trailKm(b) ?? 99) - 9)),
    );
  }, [trails, f, tab, progress]);
  const featured = tab === "day" && !f.q && !f.region && !f.difficulty && !f.dist && !f.type && !f.season ? list.filter((t) => t.photo).slice(0, 8) : [];
  const rest = featured.length ? list.filter((t) => !featured.includes(t)) : list;
  const setRegion = (r: Region | "") => (setF({ ...f, region: r }), setShown(PAGE));

  return (
    <div className="max-w-6xl mx-auto">
      <header className="px-[var(--page-x)] lg:px-8 pt-[calc(var(--safe-top)+1.25rem)] lg:pt-8 pb-4 flex items-center justify-between gap-3">
        <h1 className="text-[2.3rem] leading-none text-slate">השבילים</h1>
        <BackpackCount points={progress.totalPoints} />
      </header>

      <div className="px-[var(--page-x)] lg:px-8">
        <FilterBar value={f} onChange={(v) => (setF(v), setShown(PAGE))} regions={regions} resultCount={list.length} />
      </div>

      {/* Two kinds of trail, as a segmented control */}
      <div className="px-[var(--page-x)] lg:px-8 mt-3">
        <div role="tablist" aria-label="סוג מסלול" className="relative grid grid-cols-2 rounded-full bg-slate/[.06] p-1 lg:max-w-sm">
          <span aria-hidden="true" className="absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-full bg-white shadow-[0_2px_8px_-2px_rgba(46,36,29,.25)] transition-[inset-inline-start] duration-300" style={{ insetInlineStart: tab === "day" ? 4 : "calc(50%)" }} />
          {TABS.map((t) => (
            <button key={t.v} role="tab" aria-selected={tab === t.v} className={`relative min-h-[42px] rounded-full text-[14.5px] font-semibold transition-colors ${tab === t.v ? "text-slate" : "text-slate/55"}`} onClick={() => (setTab(t.v), setShown(PAGE))}>
              {t.l}
            </button>
          ))}
        </div>
      </div>

      {tab === "day" && (
        <div className="mt-3 flex gap-2 overflow-x-auto scroll-x px-[var(--page-x)] lg:px-8 pb-1" role="group" aria-label="אזור">
          <button className="chip shrink-0" aria-pressed={!f.region} onClick={() => setRegion("")}>
            כל הארץ
          </button>
          {regions.map((r) => (
            <button key={r} className="chip shrink-0" aria-pressed={f.region === r} onClick={() => setRegion(f.region === r ? "" : r)}>
              {REGION_LABEL[r]}
            </button>
          ))}
        </div>
      )}

      {loading && (
        <ul className="px-[var(--page-x)] mt-6 grid gap-5" aria-busy="true">
          {Array.from({ length: 3 }, (_, i) => (
            <li key={i} className="skeleton aspect-[16/10] rounded-[24px]" />
          ))}
        </ul>
      )}
      {error && <p className="px-[var(--page-x)] py-10 text-danger">טעינת השבילים נכשלה.</p>}

      {featured.length > 0 && (
        <section className="mt-6" aria-labelledby="feat-h">
          <h2 id="feat-h" className="px-[var(--page-x)] lg:px-8 text-[1.35rem] text-slate">
            מומלצים לטיול יום
          </h2>
          <ul className="mt-3 flex gap-3 overflow-x-auto scroll-x px-[var(--page-x)] lg:px-8 pb-1 snap-x snap-mandatory scroll-px-[var(--page-x)]">
            {featured.map((t) => (
              <TrailCard key={t.id} t={t} p={progress.byTrail.get(t.id)} completed={progress.completedSegments} featured />
            ))}
          </ul>
        </section>
      )}

      {data && (
        <section className="mt-7 px-[var(--page-x)] lg:px-8">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[1.35rem] text-slate">{tab === "long" ? "שבילים ארוכים" : f.region ? REGION_LABEL[f.region] : featured.length ? "כל המסלולים" : "מסלולים"}</h2>
            <span className="text-[13px] text-mute" aria-live="polite">
              <span className="num">{list.length.toLocaleString("he-IL")}</span> מסלולים
            </span>
          </div>
          {!list.length ? (
            <EmptyState title="לא נמצאו מסלולים" body="נסו מילה אחרת או נקו את הסינון." />
          ) : (
            <ul className="mt-3 grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
              {rest.slice(0, shown).map((t) => (
                <TrailCard key={t.id} t={t} p={progress.byTrail.get(t.id)} completed={progress.completedSegments} />
              ))}
            </ul>
          )}
          {shown < rest.length && (
            <button className="btn btn-quiet bg-white w-full mt-6 min-h-[50px]" onClick={() => setShown((n) => n + PAGE)}>
              עוד מסלולים
            </button>
          )}
        </section>
      )}
    </div>
  );
}
