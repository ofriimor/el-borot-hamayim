"use client";
import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import FilterBar from "@/components/FilterBar";
import TrailCard from "@/components/TrailCard";
import { BackpackCount, EmptyState, LoadFailed } from "@/components/bits";
import { REGION_LABEL, useProgress, useTrailData } from "@/lib/data";
import { activeFilterCount, applyFilters, EMPTY_FILTERS, isDayRoute, loved, TABS, tabFilter, trailKm, type Filters, type Tab } from "@/lib/filters";
import { heartsAvailable, useHearts } from "@/lib/hearts";
import { REGION_ORDER } from "@/lib/regions";
import { useAppState } from "@/lib/store";
import { useWide } from "@/lib/useWide";

const PAGE = 24;
/** Where you were in the list, so coming back from a trail lands on the same card. */
const memory: { f: Filters; tab: Tab; shown: number } = { f: EMPTY_FILTERS, tab: "day", shown: PAGE };

export default function TrailsPage() {
  const { data, error, loading, retry } = useTrailData();
  const { activities } = useAppState();
  const trails = useMemo(() => data?.trails ?? [], [data]);
  const progress = useProgress(trails, activities);
  const [f, setF] = useState<Filters>(memory.f);
  const [tab, setTab] = useState<Tab>(memory.tab);
  const [shown, setShown] = useState(memory.shown);
  useEffect(() => void Object.assign(memory, { f, tab, shown }), [f, tab, shown]);
  const regions = useMemo(() => REGION_ORDER.filter((r) => trails.some((t) => t.region === r && isDayRoute(t))), [trails]);

  const { mine } = useHearts();
  const tabs = heartsAvailable() ? TABS : TABS.filter((t) => t.v !== "loved");
  // A search looks everywhere, whichever kind is open; its results stay in the order of the match.
  const searching = !!f.q.trim();
  // The list follows the typing without holding the keyboard back.
  const calm = useDeferredValue(f);

  const list = useMemo(() => {
    const fit = applyFilters(trails, calm, progress);
    if (calm.q.trim()) return fit;
    if (tab === "loved") return loved(fit, mine);
    return tabFilter(fit, tab, progress).sort(
      (a, b) =>
        Number(!!b.photo) - Number(!!a.photo) ||
        Number(trailKm(b) != null) - Number(trailKm(a) != null) ||
        (tab === "long" ? (trailKm(b) ?? 0) - (trailKm(a) ?? 0) : Math.abs((trailKm(a) ?? 99) - 9) - Math.abs((trailKm(b) ?? 99) - 9)),
    );
  }, [trails, calm, tab, progress, mine]);
  // A phone swipes through eight; a wide screen shows one row of four.
  const wide = useWide();
  const at = Math.max(0, tabs.findIndex((t) => t.v === tab));
  const featured = tab === "day" && !searching && !f.region && !f.difficulty && !f.dist && !f.type && !f.season ? list.filter((t) => t.photo).slice(0, wide ? 4 : 8) : [];
  const rest = featured.length ? list.filter((t) => !featured.includes(t)) : list;

  return (
    <div className="mx-auto max-w-6xl">
      <header className="px-[var(--page-x)] lg:px-8 pt-[calc(var(--safe-top)+1.25rem)] lg:pt-8 pb-4 flex items-center justify-between gap-3">
        <h1 className="text-[2.3rem] leading-none text-slate">השבילים</h1>
        <BackpackCount points={progress.totalPoints} />
      </header>

      <div className="px-[var(--page-x)] lg:px-8">
        <FilterBar value={f} onChange={(v) => (setF(v), setShown(PAGE))} regions={regions} resultCount={list.length} />
      </div>

      {/* The two kinds of trail and the ones you hearted, as a segmented control */}
      {!searching && (
        <div className="px-[var(--page-x)] lg:px-8 mt-3">
          <div role="tablist" aria-label="סוג מסלול" className="relative grid rounded-full bg-cream/60 p-1 lg:max-w-md" style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }}>
            <span aria-hidden="true" className="absolute top-1 bottom-1 rounded-full bg-olive shadow-[0_2px_8px_-2px_rgba(126,144,106,.45)] transition-[inset-inline-start] duration-300" style={{ width: `calc((100% - 8px) / ${tabs.length})`, insetInlineStart: `calc(4px + (100% - 8px) * ${at / tabs.length})` }} />
            {tabs.map((t) => (
              <button key={t.v} role="tab" aria-selected={tab === t.v} className={`relative min-h-[42px] rounded-full text-[14.5px] font-semibold transition-colors ${tab === t.v ? "text-white" : "text-slate/80"}`} onClick={() => (setTab(t.v), setShown(PAGE))}>
                {t.l}
              </button>
            ))}
          </div>
        </div>
      )}

      {!searching && tab !== "loved" && (
        <Link href="/match" className="mx-[var(--page-x)] mt-5 flex min-h-[72px] items-center gap-4 rounded-[26px] bg-cream px-5 py-4 lg:hidden">
          <span className="min-w-0 flex-1">
            <span className="font-display block text-[1.2rem] font-extrabold leading-tight text-slate">לא יודעים לאן?</span>
            <span className="mt-0.5 block text-[14.5px] text-mute">Nomi תמצא מסלול שמתאים לכם</span>
          </span>
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-slate text-white" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </span>
        </Link>
      )}

      {loading && (
        <ul className="px-[var(--page-x)] mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:px-8" aria-busy="true">
          {Array.from({ length: 3 }, (_, i) => (
            <li key={i} className="skeleton aspect-[16/10] rounded-[24px]" />
          ))}
        </ul>
      )}
      {error && <LoadFailed retry={retry} />}

      {featured.length > 0 && (
        <section className="mt-6" aria-labelledby="feat-h">
          <h2 id="feat-h" className="px-[var(--page-x)] lg:px-8 text-[1.35rem] text-slate">
            מומלצים לטיול יום
          </h2>
          <ul className="mt-3 flex gap-3 overflow-x-auto scroll-x px-[var(--page-x)] pb-1 snap-x snap-mandatory scroll-px-[var(--page-x)] lg:grid lg:grid-cols-4 lg:gap-4 lg:overflow-visible lg:px-8">
            {featured.map((t) => (
              <TrailCard key={t.id} t={t} p={progress.byTrail.get(t.id)} completed={progress.completedSegments} featured />
            ))}
          </ul>
        </section>
      )}

      {data && (
        <section className="mt-7 px-[var(--page-x)] lg:px-8">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[1.35rem] text-slate">{searching ? "תוצאות חיפוש" : tab === "loved" ? "מסלולים שאהבתי" : tab === "long" ? "שבילים ארוכים" : f.region ? REGION_LABEL[f.region] : featured.length ? "כל המסלולים" : "מסלולים"}</h2>
            <span className="text-[13px] text-mute" aria-live="polite">
              <span className="num">{list.length.toLocaleString("he-IL")}</span> מסלולים
            </span>
          </div>
          {!list.length && tab === "loved" && !searching && !activeFilterCount(f) ? (
            <EmptyState title="עוד לא סימנתם לב" body="לחצו על הלב בעמוד של מסלול, והוא יחכה לכם כאן." />
          ) : !list.length ? (
            <EmptyState title="לא נמצאו מסלולים" body="נסו מילה אחרת או נקו את הסינון." />
          ) : (
            <ul className="mt-3 grid gap-x-4 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
              {rest.slice(0, shown).map((t) => (
                <TrailCard key={t.id} t={t} p={progress.byTrail.get(t.id)} completed={progress.completedSegments} />
              ))}
            </ul>
          )}
          {shown < rest.length && (
            <button className="btn btn-dark mt-6 min-h-[56px] w-full text-[1.05rem]" onClick={() => setShown((n) => n + PAGE)}>
              עוד מסלולים
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 9l7 7 7-7" />
              </svg>
            </button>
          )}
        </section>
      )}
    </div>
  );
}
