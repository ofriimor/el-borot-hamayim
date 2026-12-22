"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useOpenTrail, useSoftNav } from "@/lib/openTrail";
import { useEffect, useMemo, useState } from "react";
import { TrailHero, KeyFacts } from "@/components/TrailHero";
import { EmptyState, LoadFailed, TrailMap, regionText } from "@/components/bits";
import { Backpack } from "@/components/brand";
import CompletionSheet from "@/components/CompletionSheet";
import type { MapSelection } from "@/components/TrailMap";
import TrailDetails from "@/components/TrailDetails";
import Picture from "@/components/Picture";
import { HeartButton } from "@/components/Heart";
import { useProgress, useTrailData } from "@/lib/data";
import { heightsOf, segmentGrade, trailGrade } from "@/lib/difficulty";
import { DifficultyTag } from "@/components/Difficulty";
import AnecdoteCard from "@/components/AnecdoteCard";
import ElevationProfile from "@/components/ElevationProfile";
import { formatKm } from "@/lib/geo";
import { isLoop } from "@/lib/filters";
import { loadGeometry } from "@/lib/geometry";
import { REGION_NAMES } from "@/lib/regions";
import { segmentPath, segmentTrail } from "@/lib/segmentTrail";
import { potentialPoints, segmentKm, trailValue } from "@/lib/rewards";
import { useAppState } from "@/lib/store";
import { distanceFact, durationText, splitFact } from "@/lib/trailFacts";
import type { Segment, Trail } from "@/lib/types";

type Recording = { ids: string[]; whole: boolean } | null;

export default function TrailPage() {
  const { id } = useParams<{ id: string }>();
  const { close } = useOpenTrail();
  const { data, loading, error, retry } = useTrailData();
  const { activities } = useAppState();
  const trails = useMemo(() => data?.trails ?? [], [data]);
  const progress = useProgress(trails, activities);
  const trail = trails.find((t) => t.id === id || t.aliases?.includes(id));
  const [sel, setSel] = useState<MapSelection>({ trailId: null, segmentId: null });
  const [lineState, setLineState] = useState<"idle" | "loading" | "failed">("idle");
  const [recording, setRecording] = useState<Recording>(null);
  const [picking, setPicking] = useState<Set<string> | null>(null);

  useEffect(() => {
    if (!trail?.lazy || trail.lines.length || !trail.osm) return;
    setLineState("loading");
    loadGeometry(trail.osm.id).then((g) => setLineState(g ? "idle" : "failed"));
  }, [trail?.id, trail?.lazy, trail?.lines.length, trail?.osm]);

  if (loading)
    return (
      <div>
        <div className="h-[52vh] skeleton" />
        <div className="max-w-3xl mx-auto px-5 mt-5 grid gap-3">
          <div className="skeleton h-32 rounded-[22px]" />
          <div className="skeleton h-14 rounded-full" />
        </div>
      </div>
    );
  if (error) return <LoadFailed retry={retry} />;
  if (!trail)
    return (
      <EmptyState title="המסלול לא נמצא" body="ייתכן שהקישור שגוי, או שהמסלול הוסר.">
        <Link className="btn btn-accent" href="/trails">
          לכל המסלולים
        </Link>
      </EmptyState>
    );

  const completed = progress.completedSegments;
  const b = progress.byTrail.get(trail.id) ?? { done: 0, total: trail.segments.length };
  const single = trail.segments.length === 1;
  const allDone = b.total > 0 && b.done === b.total;
  const dist = distanceFact(trail);
  const grade = trailGrade(trail);
  const selSeg = sel.segmentId ? trail.segments.find((s) => s.id === sel.segmentId) ?? null : null;
  const segHeights = selSeg && !single ? heightsOf(trail, selSeg) : null;
  const heights = segHeights ?? heightsOf(trail);
  const loop = isLoop(trail);
  const earned = trail.segments.reduce((a, s) => a + (progress.firstCompletion.get(s.id)?.points ?? 0), 0);
  const potential = potentialPoints(trail, completed);
  const firstSeg = trail.segments[0];
  const pct = b.total ? Math.round((b.done / b.total) * 100) : 0;


  return (
    <article className="pb-36 lg:pb-12">
      <TrailHero trail={trail} onBack={() => close(trail.id)}>
        <h1 className="text-[2.15rem] leading-[1.05] text-white drop-shadow-[0_2px_12px_rgba(0,0,0,.35)]">{trail.nameHe}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-white/80">
          <span>{regionText(trail)}</span>
          {!single && <span>· {trail.segments.length} מקטעים</span>}
          {grade && <span className="rounded-full bg-white/15 px-2.5 py-1 text-[12.5px] font-semibold text-white backdrop-blur"><DifficultyTag grade={grade} light /></span>}
        </div>
      </TrailHero>

      <div className="relative z-[1]">
       <div className="settle mx-auto max-w-3xl px-5 lg:grid lg:max-w-6xl lg:grid-cols-2 lg:items-start lg:gap-x-8 lg:px-8">
        <div className="lg:col-span-2">
          <KeyFacts trail={trail} />
        </div>
        <div className="min-w-0">

        {/* Backpacks: expected vs earned, and how it's computed */}
        <section aria-label="מוצ׳ילות" className="mt-4 rounded-[26px] tile-deep p-5">
          <div className="flex items-center gap-4">
            <Backpack size={52} muted={allDone} />
            <div className="flex-1 leading-tight">
              <div className="text-[13px] font-bold text-cream/65">{allDone ? "נאספו במסלול" : earned ? "נותרו לאסוף" : "תקבלו בסימון"}</div>
              <div className="num signed text-[2.2rem] leading-none mt-1">{allDone ? earned.toLocaleString("he-IL") : `+${potential.toLocaleString("he-IL")}`}</div>
            </div>
            {!single && (
              <div className="text-end leading-tight">
                <div className="num text-[1.6rem]">{pct}%</div>
                <div className="text-[12px] text-cream/65">
                  {b.done}/{b.total} מקטעים
                </div>
              </div>
            )}
          </div>
          {!single && b.total > 0 && (
            <div className="mt-4 h-1.5 rounded-full bg-white/15 overflow-hidden" aria-hidden="true">
              <div className="h-full rounded-full bg-water" style={{ width: `${pct}%` }} />
            </div>
          )}
          {trailValue(trail) === 0 && <p className="mt-3 text-[13px] text-cream/70">אין עדיין אורך למסלול, ולכן אין ניקוד.</p>}
        </section>

        <AnecdoteCard id={trail.id} />

        {heights && <ElevationProfile h={heights} km={segHeights ? segmentKm(selSeg!, trail) : dist?.km ?? null} officialGain={segHeights ? null : trail.official.elevationGainM} title={segHeights ? `הגובה במקטע ${selSeg!.n}` : "הגובה לאורך הדרך"} />}

        {/* Map */}
        <section className="mt-8" aria-label="מפת המסלול">
          <h2 className="text-[1.35rem] text-slate">המסלול במפה</h2>
          <div className="mt-3 relative h-[46vh] min-h-[280px] max-h-[460px] rounded-[24px] overflow-hidden bg-cream">
            {trail.lines.length ? (
              <TrailMap
                className="absolute inset-0"
                trails={[trail]}
                completed={completed}
                selection={sel}
                onSelect={setSel}
                focus={sel.segmentId ? trail.segments.find((s) => s.id === sel.segmentId)?.bbox ?? trail.bbox : trail.bbox}
                showPoints={false}
                endpoints={{ start: trail.start ?? null, end: loop ? null : trail.end ?? null }}
              />
            ) : (
              <div className="absolute inset-0 grid place-items-center text-mute">{lineState === "loading" ? <span className="skeleton absolute inset-0" /> : "קו המסלול לא זמין כרגע"}</div>
            )}
          </div>
          {selSeg && !single && (
            <ol className="mt-3 card overflow-hidden">
              <SegmentRow trail={trail} s={selSeg} done={completed.has(selSeg.id)} picked={null} />
            </ol>
          )}
        </section>

        </div>
        <div className="min-w-0 lg:[&>:first-child]:mt-4">
        {/* Segments */}
        {!single && (
          <section className="mt-8">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[1.35rem] text-slate">המקטעים</h2>
              {picking ? (
                <button className="min-h-[44px] px-2 text-[14px] font-bold text-mute" onClick={() => setPicking(null)}>
                  ביטול
                </button>
              ) : (
                <button className="min-h-[44px] px-2 text-[14px] font-bold text-olive-ink" onClick={() => setPicking(new Set())}>
                  כמה מקטעים בטיול אחד
                </button>
              )}
            </div>
            <ol className="mt-3 card divide-y divide-rule overflow-hidden">
              {trail.segments.map((s, i) => (
                <SegmentRow
                  key={s.id}
                  trail={trail}
                  s={s}
                  done={completed.has(s.id)}
                  heading={trail.region === "national" && s.region !== trail.segments[i - 1]?.region ? REGION_NAMES[s.region!] : null}
                  picked={picking ? picking.has(s.id) : null}
                  onPick={() =>
                    setPicking((p) => {
                      const n = new Set(p);
                      if (!n.delete(s.id)) n.add(s.id);
                      return n;
                    })
                  }
                />
              ))}
            </ol>
          </section>
        )}

        <TrailDetails trail={trail} trails={trails} />
        </div>

      </div>

       </div>
      {/* Primary action, docked above the bottom navigation so it is never covered */}
      <div className="dock z-sheet">
       <div className="glass flex gap-2 rounded-full p-1.5">
        {picking ? (
          <button className="btn btn-primary flex-1 min-h-[54px]" disabled={!picking.size} onClick={() => (setRecording({ ids: [...picking], whole: false }), setPicking(null))}>
            {picking.size ? `סימון ${picking.size} מקטעים כטיול אחד` : "בחרו מקטעים"}
          </button>
        ) : single ? (
          <button className={`btn flex-1 min-h-[54px] text-[1.02rem] ${allDone ? "bg-white text-slate" : "btn-primary"}`} onClick={() => setRecording({ ids: [firstSeg.id], whole: false })}>
            {allDone ? "הושלם · רישום טיול חוזר" : "סימון שעשיתי"}
          </button>
        ) : !allDone ? (
          <button className="btn btn-primary flex-1 min-h-[54px]" onClick={() => setRecording({ ids: [], whole: true })}>
            סימון שעשיתי
          </button>
        ) : (
          <p className="flex-1 text-center text-[15px] font-semibold text-olive-ink py-3">השביל הושלם</p>
        )}
        {!picking && <HeartButton trailId={trail.id} className="min-h-[54px]" />}
       </div>
      </div>

      {recording && <CompletionSheet trail={trail} trails={trails} segmentIds={recording.ids} wholeTrail={recording.whole} completed={completed} onClose={() => setRecording(null)} />}
    </article>
  );
}

/** One segment: what kind of day it is, and the way to its own page. While choosing several, it is a checkbox. */
function SegmentRow({ trail, s, done, heading, picked, onPick }: { trail: Trail; s: Segment; done: boolean; heading?: string | null; picked: boolean | null; onPick?: () => void }) {
  const go = useSoftNav();
  const view = segmentTrail(trail, s);
  const time = durationText(view);
  const grade = segmentGrade(s, trail);
  const href = `/trails/${segmentPath(trail, s)}`;
  const body = (
    <>
      <span className={`num grid h-9 w-9 shrink-0 place-items-center rounded-full text-[15px] ${done ? "bg-olive text-white" : "bg-sand text-slate"}`}>{s.n}</span>
      <span className="min-w-0 flex-1 text-start">
        <span className="block text-[15.5px] font-semibold leading-snug text-ink">{s.nameHe}</span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-mute">
          <span>
            <span className="num">{formatKm(segmentKm(s, trail) ?? 0, 1)}</span> ק״מ
          </span>
          {time && <span>{splitFact(time).num} {splitFact(time).unit}</span>}
          {grade && <DifficultyTag grade={grade} />}
          {done && <span className="font-bold text-olive-ink">הושלם</span>}
        </span>
      </span>
    </>
  );
  const row = "flex w-full min-h-[68px] items-center gap-3 px-4 py-3";
  return (
    <li>
      {heading && <h3 className="bg-sand/60 px-4 py-2 text-[13px] font-bold text-mute">{heading}</h3>}
      {picked != null ? (
        <button className={row} aria-pressed={picked} onClick={onPick}>
          {body}
          <span aria-hidden="true" className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 ${picked ? "border-slate bg-slate text-white" : "border-slate/25 text-transparent"}`}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
          </span>
        </button>
      ) : (
        <Link
          href={href}
          prefetch={false}
          className={`${row} transition-colors active:bg-sand/60`}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            go(href, "left");
          }}
        >
          {body}
          {s.photo && (
            <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[16px] bg-sand max-[359px]:hidden">
              <Picture photo={s.photo} alt="" sharp={false} />
            </span>
          )}
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-faint"><path d="M15 5l-7 7 7 7" /></svg>
        </Link>
      )}
    </li>
  );
}
