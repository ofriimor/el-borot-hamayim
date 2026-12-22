"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { EmptyState, LoadFailed, TrailMap, regionText } from "@/components/bits";
import { Backpack } from "@/components/brand";
import CompletionSheet from "@/components/CompletionSheet";
import { DifficultyTag } from "@/components/Difficulty";
import AnecdoteCard from "@/components/AnecdoteCard";
import ElevationProfile from "@/components/ElevationProfile";
import TrailDetails from "@/components/TrailDetails";
import { KeyFacts, TrailHero } from "@/components/TrailHero";
import { useProgress, useTrailData } from "@/lib/data";
import { segmentGrade } from "@/lib/difficulty";
import { getGeo, loadGeometry, useGeoVersion } from "@/lib/geometry";
import { useSoftNav } from "@/lib/openTrail";
import { scoreFor } from "@/lib/rewards";
import { segmentGeoId, segmentPath, segmentTrail } from "@/lib/segmentTrail";
import { useAppState } from "@/lib/store";
import type { Segment, Trail } from "@/lib/types";

/** One segment of a long trail, with everything a day route has. */
export default function SegmentPage() {
  const { id, seg } = useParams<{ id: string; seg: string }>();
  const router = useRouter();
  const { data, loading, error, retry } = useTrailData();
  const { activities } = useAppState();
  const trails = useMemo(() => data?.trails ?? [], [data]);
  const progress = useProgress(trails, activities);
  const trail = trails.find((t) => t.id === id);
  const s = trail && trail.segments.length > 1 ? trail.segments.find((x) => String(x.n) === seg) : undefined;
  const [recording, setRecording] = useState(false);
  const version = useGeoVersion();
  const geoId = s ? segmentGeoId(s) : null;
  useEffect(() => {
    if (geoId) loadGeometry(geoId);
  }, [geoId]);
  const view = useMemo(() => {
    void version; // redraws once the exact line is here
    return trail && s ? segmentTrail(trail, s, getGeo(segmentGeoId(s))) : null;
  }, [trail, s, version]);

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
  if (!trail || !s || !view)
    return (
      <EmptyState title="המקטע לא נמצא" body="ייתכן שהקישור שגוי.">
        <Link className="btn btn-accent" href={trail ? `/trails/${trail.id}` : "/trails"}>
          {trail ? `אל ${trail.nameHe}` : "לכל המסלולים"}
        </Link>
      </EmptyState>
    );

  const done = progress.completedSegments.has(s.id);
  const grade = segmentGrade(s, trail);
  const points = done ? progress.firstCompletion.get(s.id)?.points ?? 0 : scoreFor(s, trail).total;
  const at = trail.segments.indexOf(s);

  return (
    <article className="pb-36 lg:pb-12">
      <TrailHero trail={view} onBack={() => (history.length > 1 ? router.back() : router.push(`/trails/${trail.id}`))}>
        <Link href={`/trails/${trail.id}`} className="inline-flex min-h-[40px] items-center text-[14px] font-semibold text-white/85">
          {trail.nameHe} · מקטע <span className="num mx-1">{s.n}</span> מתוך <span className="num ms-1">{trail.segments.length}</span>
        </Link>
        <h1 className="mt-1 text-[2.05rem] leading-[1.08] text-white drop-shadow-[0_2px_12px_rgba(0,0,0,.35)]">{s.nameHe}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-white/80">
          <span>{regionText(view)}</span>
          {grade && (
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-[12.5px] font-semibold text-white backdrop-blur">
              <DifficultyTag grade={grade} light />
            </span>
          )}
        </div>
      </TrailHero>

      <div className="relative z-[1]">
        <div className="settle mx-auto max-w-3xl px-5 lg:grid lg:max-w-6xl lg:grid-cols-2 lg:items-start lg:gap-x-8 lg:px-8">
          <div className="lg:col-span-2">
            <KeyFacts trail={view} />
          </div>
          <div className="min-w-0">

          <section aria-label="מוצ׳ילות" className="mt-4 flex items-center gap-4 rounded-[26px] tile-deep p-5">
            <Backpack size={52} muted={done} />
            <div className="flex-1 leading-tight">
              <div className="text-[13px] font-bold text-cream/65">{done ? "נאספו במקטע" : "תקבלו בסימון"}</div>
              <div className="num signed mt-1 text-[2.2rem] leading-none">{done ? points.toLocaleString("he-IL") : `+${points.toLocaleString("he-IL")}`}</div>
            </div>
          </section>

          <AnecdoteCard id={s.id} />

          {view.hgt && <ElevationProfile h={view.hgt} km={view.computedKm} title="הגובה לאורך הדרך" />}

          <section className="mt-8" aria-label="מפת המקטע">
            <h2 className="text-[1.35rem] text-slate">המקטע במפה</h2>
            <div className="mt-3 relative h-[46vh] min-h-[280px] max-h-[460px] rounded-[24px] overflow-hidden bg-cream">
              <TrailMap className="absolute inset-0" trails={[view]} completed={progress.completedSegments} selection={{ trailId: null, segmentId: null }} onSelect={() => {}} focus={view.bbox} showPoints={false} endpoints={{ start: view.start ?? null, end: view.end ?? null }} />
            </div>
          </section>

          </div>
          <div className="min-w-0 lg:[&>:first-child]:mt-4">
          <TrailDetails trail={view} trails={trails} />

          <nav aria-label="מקטעים סמוכים" className="mt-8 grid grid-cols-2 gap-2.5">
            <Near trail={trail} s={trail.segments[at - 1]} label="המקטע הקודם" way="right" />
            <Near trail={trail} s={trail.segments[at + 1]} label="המקטע הבא" way="left" />
          </nav>
          </div>
        </div>
      </div>

      <div className="dock z-sheet">
        <div className="glass flex gap-2 rounded-full p-1.5">
          <button className={`btn flex-1 min-h-[54px] text-[1.02rem] ${done ? "bg-white text-slate" : "btn-primary"}`} onClick={() => setRecording(true)}>
            {done ? "הושלם · רישום טיול חוזר" : "סימון שעשיתי"}
          </button>
        </div>
      </div>
      {recording && <CompletionSheet trail={trail} trails={trails} segmentIds={[s.id]} completed={progress.completedSegments} onClose={() => setRecording(false)} />}
    </article>
  );
}

/** The next day's walk. It takes this page's place, so "back" still leads to the whole trail. */
function Near({ trail, s, label, way }: { trail: Trail; s?: Segment; label: string; way: "left" | "right" }) {
  const go = useSoftNav();
  if (!s) return <span />;
  const href = `/trails/${segmentPath(trail, s)}`;
  return (
    <Link
      href={href}
      replace
      prefetch={false}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        go(href, way, true);
      }}
      className={`min-h-[76px] rounded-[20px] bg-cream px-4 py-3 leading-snug ${way === "left" ? "text-end" : ""}`}
    >
      <span className="block text-[12.5px] text-mute">{label}</span>
      <span className="mt-0.5 block text-[15px] font-semibold text-slate">{s.nameHe}</span>
    </Link>
  );
}
