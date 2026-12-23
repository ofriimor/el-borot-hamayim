"use client";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import BottomSheet from "@/components/BottomSheet";
import FilterBar from "@/components/FilterBar";
import Signature from "./Signature";
import SelectionPanel from "@/components/SelectionPanel";
import TrailRow from "@/components/TrailRow";
import { BackpackCount, TrailMap } from "@/components/bits";
import NaomiButton from "@/components/guide/Naomi";
import type { MapSelection } from "@/components/TrailMap";
import { useProgress, useTrailData } from "@/lib/data";
import { applyFilters, isLoop, EMPTY_FILTERS, type Filters } from "@/lib/filters";
import { bboxIntersects } from "@/lib/geo";
import { loadGeometry } from "@/lib/geometry";
import { useAppState } from "@/lib/store";
import type { BBox, Region, Trail } from "@/lib/types";

function anchor(t: Trail): [number, number] | null {
  return t.start ?? t.center ?? null;
}

/** The map tab. Mounted by AppShell on the first visit and kept alive, so coming back never reloads the map. */
export default function MapScreen({ active }: { active: boolean }) {
  const { data, error } = useTrailData();
  const { activities } = useAppState();
  const trails = useMemo(() => data?.trails ?? [], [data]);
  const progress = useProgress(trails, activities);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [sel, setSel] = useState<MapSelection>({ trailId: null, segmentId: null });
  const [view, setView] = useState<BBox | null>(null);
  const [focus, setFocus] = useState<BBox | null>(null);
  const [snap, setSnap] = useState<"peek" | "half" | "full">("peek");
  const [loadingLine, setLoadingLine] = useState(false);
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const mq = matchMedia("(min-width: 1024px)");
    const on = () => setDesktop(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  // Keep fitted routes clear of the search bar and of the sheet (mobile) or side panel (desktop).
  const fitPadding = desktop ? { top: 100, bottom: 50, left: 50, right: 470 } : { top: 110, bottom: Math.round((typeof innerHeight === "number" ? innerHeight : 800) * 0.66), left: 28, right: 28 };

  // The list and the map follow the typing without holding the keyboard back.
  const calm = useDeferredValue(filters);
  const filtered = useMemo(() => applyFilters(trails, calm, progress), [trails, calm, progress]);
  const inView = useMemo(() => {
    // A search lists what was found, in the order of the match, wherever the map is.
    if (!view || calm.q.trim()) return filtered;
    const cx = (view[0] + view[2]) / 2,
      cy = (view[1] + view[3]) / 2;
    return filtered
      .filter((t) => {
        if (t.bbox) return bboxIntersects(t.bbox, view);
        const a = anchor(t);
        return !a || (a[0] >= view[0] && a[0] <= view[2] && a[1] >= view[1] && a[1] <= view[3]);
      })
      .map((t) => {
        const a = anchor(t);
        return { t, d: (t.kind === "local" ? 1 : 0) * 10 + (a ? Math.hypot(a[0] - cx, a[1] - cy) : 5) };
      })
      .sort((a, b) => a.d - b.d)
      .map((x) => x.t);
  }, [filtered, view, calm.q]);
  const regions = useMemo(() => [...new Set(trails.map((t) => t.region).filter(Boolean))] as Region[], [trails]);
  const selTrail = sel.trailId ? trails.find((t) => t.id === sel.trailId) ?? null : null;

  function select(s: MapSelection, fly = false) {
    setSel(s);
    if (!s.trailId) return setSnap("peek");
    setSnap("half");
    const t = trails.find((x) => x.id === s.trailId);
    if (!t) return;
    const seg = s.segmentId ? t.segments.find((x) => x.id === s.segmentId) : null;
    const bb = seg?.bbox ?? t.bbox;
    if (bb && fly) setFocus([...bb] as BBox);
    if (t.lazy && !t.lines.length && t.osm) {
      const a = anchor(t);
      if (a) setFocus([a[0], a[1], a[0], a[1]]);
      setLoadingLine(true);
      loadGeometry(t.osm.id)
        .then((g) => g && setFocus([...g.bbox] as BBox))
        .finally(() => setLoadingLine(false));
    }
  }

  // Typing a search opens the sheet so results are visible.
  useEffect(() => {
    if (filters.q && snap === "peek") setSnap("half");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.q]);

  const list = (
    <div className="px-2 pb-4">
      {error && <p className="mt-6 text-danger text-sm">טעינת השבילים נכשלה.</p>}
      {data && inView.length === 0 && <p className="mt-8 text-center text-mute">{filters.q.trim() ? "לא מצאנו מסלול כזה. נסו מילה אחרת." : "אין כאן מסלולים. נסו להתרחק במפה."}</p>}
      <ul className="mt-2">
        {inView.slice(0, 60).map((t) => (
          <TrailRow key={t.id} t={t} p={progress.byTrail.get(t.id)} completed={progress.completedSegments} onClick={() => select({ trailId: t.id, segmentId: null }, true)} />
        ))}
      </ul>
      <Signature />
    </div>
  );

  const panel = selTrail ? (
    <SelectionPanel
      trail={selTrail}
      trails={trails}
      segmentId={sel.segmentId}
      progress={progress}
      loadingLine={loadingLine}
      onSelectSegment={(id) => select({ trailId: selTrail.id, segmentId: id }, true)}
      onClose={() => select({ trailId: null, segmentId: null })}
    />
  ) : (
    list
  );

  const sheetHeader = !selTrail && (
    <div className="flex items-center justify-between gap-3 px-5 pb-3">
      <div className="min-w-0 lg:flex lg:flex-1 lg:items-baseline lg:justify-between">
        <h2 className="text-[1.3rem] leading-tight text-slate">{filters.q.trim() ? "תוצאות חיפוש" : "מסלולים באזור"}</h2>
        <span className="text-[13px] text-mute">
          <span className="num">{inView.length.toLocaleString("he-IL")}</span> מסלולים
        </span>
      </div>
    </div>
  );

  return (
    <div inert={!active} aria-hidden={!active} className={`fixed inset-0 overflow-hidden lg:top-16 ${active ? "" : "invisible"} [--map-controls-top:calc(var(--safe-top)+8rem)] lg:[--map-controls-top:5rem]`}>
      <h1 className="sr-only">מפת השבילים</h1>
      <TrailMap className={`absolute inset-0 z-map map-full ${snap === "peek" ? "" : selTrail ? "sheet-trail" : "sheet-list"}`} trails={filtered} completed={progress.completedSegments} selection={sel} onSelect={(s) => select(s)} onViewChange={setView} focus={focus} fitPadding={fitPadding} pointsOnly endpoints={selTrail && !sel.segmentId ? { start: selTrail.start, end: isLoop(selTrail) ? null : selTrail.end } : null} />

      {/* Soft fades that tie the map into the app chrome */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-32 z-map-ui bg-gradient-to-b from-[#C6E3F1]/60 via-[#C6E3F1]/20 to-transparent lg:hidden" />

      {/* The only two controls on the map: search and the backpack counter */}
      <div className="absolute inset-x-0 top-0 z-map-ui pointer-events-none pt-[calc(var(--safe-top)+0.6rem)] px-3 lg:pt-4 lg:pe-5 lg:ps-[460px]">
        <div className="flex items-start gap-2 lg:max-w-[520px]">
          <div className="pointer-events-auto flex-1 min-w-0">
            <FilterBar value={filters} onChange={setFilters} regions={regions} resultCount={filtered.length} compact />
          </div>
          <div className="flex shrink-0 flex-col items-center gap-2">
            <BackpackCount points={progress.totalPoints} compact className="pointer-events-auto" />
            <NaomiButton className="pointer-events-auto lg:hidden" />
          </div>
        </div>
      </div>

      {/* Desktop: list / selection in a side panel */}
      <aside className="hidden lg:flex flex-col absolute z-sheet right-4 top-4 bottom-4 w-[430px] rounded-[30px] glass-sheet overflow-hidden" aria-label="מסלולים">
        {!selTrail && <div className="pt-5">{sheetHeader}</div>}
        <div className={`flex-1 min-h-0 overflow-y-auto ${selTrail ? "pt-5" : ""}`}>{panel}</div>
      </aside>

      <BottomSheet
        snap={snap}
        onSnap={(s) => (s === "peek" && selTrail ? select({ trailId: null, segmentId: null }) : setSnap(s))}
        label={selTrail ? selTrail.nameHe : "מסלולים באזור"}
        header={sheetHeader}
        contentKey={sel.trailId ?? "list"}
        tall={!!selTrail}
      >
        {panel}
      </BottomSheet>
    </div>
  );
}
