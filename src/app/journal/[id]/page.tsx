"use client";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import ActivityForm from "@/components/ActivityForm";
import { EmptyState, Star, TrailArt, TrailMap } from "@/components/bits";
import { usePhotoTone } from "@/lib/photoTone";
import { Backpack } from "@/components/brand";
import PhotoThumb from "@/components/PhotoThumb";
import ShareStudio from "@/components/ShareStudio";
import { buildIndex, computeProgress, useProgress, useTrailData } from "@/lib/data";
import { computeAchievements } from "@/lib/achievements";
import { bboxOf, durationStat, formatKm, trackDistanceKm } from "@/lib/geo";
import { loadGeometry } from "@/lib/geometry";
import { deletePhoto } from "@/lib/photos";
import { segmentElevationGain, segmentKm } from "@/lib/rewards";
import { labelActivity } from "@/lib/journal";
import { segmentPath } from "@/lib/segmentTrail";
import ShareWithFriends from "@/components/ShareWithFriends";
import { heDate, type CardData } from "@/lib/shareCard";
import { actions, useAppState } from "@/lib/store";
import type { BBox } from "@/lib/types";
import { PhotoCredit } from "@/components/Credit";

function ActivityView() {
  const { id } = useParams<{ id: string }>();
  const sp = useSearchParams();
  const router = useRouter();
  const { data } = useTrailData();
  const { activities } = useAppState();
  const trails = useMemo(() => data?.trails ?? [], [data]);
  const progress = useProgress(trails, activities);
  const index = useMemo(() => buildIndex(trails), [trails]);
  const a = activities.find((x) => x.id === id);
  // The achievement this hike unlocked, if any (compare with the journal without it).
  const unlocked = useMemo(() => {
    if (!trails.length || !a) return null;
    const before = computeAchievements(trails, activities, computeProgress(trails, activities.filter((x) => x.id !== a.id)));
    const after = computeAchievements(trails, activities, progress);
    return after.find((x) => x.earned && !before.find((b) => b.id === x.id)?.earned)?.title ?? null;
  }, [trails, activities, progress, a]);
  const [mode, setMode] = useState<"view" | "edit">(() => (sp.get("details") === "1" ? "edit" : "view"));
  const wantsShare = sp.get("share") === "1";
  useEffect(() => {
    if (wantsShare && a) document.getElementById("share")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [wantsShare, a]);
  const [confirmDel, setConfirmDel] = useState(false);
  const isNew = sp.get("new") === "1";

  const segs = useMemo(() => (a ? a.segmentIds.map((s) => index.get(s)).filter((x): x is NonNullable<typeof x> => !!x) : []), [a, index]);
  // Day routes carry only a rough outline until their exact line is needed: for the map and the share card.
  useEffect(() => {
    for (const { trail } of segs) if (trail.lazy && !trail.lines.length && trail.osm) loadGeometry(trail.osm.id).catch(() => {});
  }, [segs]);
  const tx = progress.ledger.filter((t) => t.activityId === id);
  const points = tx.reduce((s, t) => s + t.points, 0);

  const trackLL = useMemo(() => (a?.track ? a.track.map((p) => [p[0], p[1]] as [number, number]) : null), [a]);
  const segLines = useMemo(() => segs.flatMap((s) => (s.seg.lines.length ? s.seg.lines : s.trail.segments.length === 1 ? s.trail.lines : [])), [segs]);
  const walked = useMemo(() => new Set(segs.flatMap((s) => (s.all ?? [s.seg]).map((x) => x.id))), [segs]);
  const mapTrails = useMemo(() => {
    const ids = new Set(segs.map((s) => s.trail.id));
    return trails
      .filter((t) => ids.has(t.id))
      .map((t) => ({ ...t, segments: t.segments.filter((s) => walked.has(s.id)) }));
  }, [segs, trails, walked]);
  const focus: BBox | null = useMemo(() => bboxOf(trackLL ? [trackLL] : segLines) as BBox | null, [trackLL, segLines]);

  const segKm = segs.reduce((s, x) => s + (segmentKm(x.seg, x.trail) ?? 0), 0);
  const time = a?.durationMin ? durationStat(a.durationMin) : null;
  const distance = a?.distanceKm ?? (a?.track ? +trackDistanceKm(a.track).toFixed(2) : segKm || null);
  const elev = segs.length === 1 ? segmentElevationGain(segs[0].seg, segs[0].trail) : null;

  const card: CardData | null = useMemo(() => {
    if (!a) return null;
    const L = labelActivity(a, index, trails);
    return {
      trailName: L.title,
      segmentsLine: L.sub,
      date: a.date,
      distanceKm: distance,
      durationMin: a.durationMin,
      elevationM: elev,
      points: points || null,
      route: trackLL ? [trackLL] : segLines,
      routeIsTrack: !!trackLL,
      totalPoints: progress.totalPoints,
      trailsDone: progress.completedTrails.length,
      achievement: unlocked,
    };
  }, [a, index, trails, distance, elev, points, trackLL, segLines, progress.totalPoints, progress.completedTrails.length, unlocked]);

  if (!a)
    return (
      <EmptyState title="הטיול לא נמצא" body="ייתכן שהטיול נמחק.">
        <Link className="btn btn-primary" href="/journal">
          ליומן
        </Link>
      </EmptyState>
    );

  if (mode === "edit")
    return (
      <div className="mx-auto max-w-2xl px-5 lg:max-w-5xl lg:px-8 pb-24">
        <h1 className="pt-[calc(var(--safe-top)+1.5rem)] lg:pt-10 pb-6 text-[2rem] text-slate">עריכת טיול</h1>
        <ActivityForm
          trails={trails}
          completed={progress.completedSegments}
          initial={a}
          submitLabel="שמירת שינויים"
          onCancel={() => setMode("view")}
          onSubmit={(d) => {
            actions.updateActivity(a.id, d);
            a.photoIds.filter((p) => !d.photoIds.includes(p)).forEach((p) => deletePhoto(p));
            setMode("view");
          }}
        />
      </div>
    );

  const heroTrail = segs.find((x) => x.trail.photo)?.trail ?? segs[0]?.trail ?? null;

  return (
    <article className="mx-auto max-w-3xl pb-24 lg:max-w-5xl">
      {/* Hero: the trail's photo melting into the page, the date and name on it */}
      <JournalHero trail={heroTrail} onBack={() => router.push("/journal")}>
        <div className="text-[13px] font-semibold text-white/80">{heDate(a.date)}</div>
        <h1 className="mt-1 text-[2.1rem] leading-[1.05] text-white drop-shadow-[0_2px_12px_rgba(0,0,0,.35)]">{card!.trailName}</h1>
        {card!.segmentsLine && <p className="mt-1 text-[15px] font-semibold text-white/85">{card!.segmentsLine}</p>}
        {!!a.rating && (
          <div className="mt-2 flex gap-1 text-cream" role="img" aria-label={`דירוג ${a.rating} מתוך 5`}>
            {Array.from({ length: a.rating }, (_, i) => (
              <Star key={i} />
            ))}
          </div>
        )}
      </JournalHero>

      <div className="relative z-[1] px-4 lg:px-6 -mt-3 grid gap-3 lg:grid-cols-2 lg:items-start lg:gap-x-6">
        <div className="grid gap-3">
        {isNew && points > 0 && (
          <div className="flex items-center gap-4 rounded-[24px] tile-deep px-5 py-4 rise">
            <Backpack size={44} />
            <div>
              <div className="text-[1.2rem] font-bold text-cream">
                <span className="num signed">+{points}</span> מוצ׳ילות חדשות
              </div>
              <div className="text-[13px] text-cream/70">כרטיס השיתוף מוכן למטה.</div>
            </div>
          </div>
        )}

        {/* Only what is known gets a tile */}
        <dl className="grid auto-cols-[minmax(0,1fr)] grid-flow-col gap-1.5 min-[360px]:gap-2">
          {distance != null && <JStat label="ק״מ" value={formatKm(distance, distance < 20 ? 1 : 0)} tone="bg-slate" />}
          {time && <JStat label={time.unit} more={time.rest} value={time.value} tone="bg-[#7d5432]" />}
          {elev != null && <JStat label="מ׳ עלייה" value={elev.toLocaleString("he-IL")} tone="bg-olive" />}
          {(points > 0 || segs.length > 0) && <JStat label={points ? "מוצ׳ילות" : "ביקור חוזר"} value={points ? `+${points}` : "שוב"} tone="bg-red" />}
        </dl>

        {(trackLL || segLines.length > 0) && (
          <section className="rounded-[26px] bg-cream p-2" aria-label="המסלול במפה">
            <div className="relative h-64 overflow-hidden rounded-[20px] bg-white">
              <TrailMap className="absolute inset-0" trails={mapTrails} completed={walked} track={trackLL} focus={focus} showControls={false} />
            </div>
            {segs.length > 0 && (
              <ul className="mt-1 divide-y divide-rule px-2">
                {segs.map(({ seg, trail, all }) => {
                  const own = all ? tx.filter((x) => all.some((s) => s.id === x.segmentId)) : tx.filter((x) => x.segmentId === seg.id);
                  const got = own.reduce((n, x) => n + x.points, 0);
                  return (
                    <li key={seg.id}>
                      <Link href={`/trails/${trail.segments.length > 1 && !all ? segmentPath(trail, seg) : trail.id}`} className="flex min-h-[48px] items-center justify-between gap-3">
                        <span className="min-w-0 truncate text-[15px] font-semibold text-slate">
                          {trail.segments.length > 1 && !all ? `${seg.n}. ${seg.nameHe}` : trail.nameHe}
                        </span>
                        <span className="shrink-0 text-[13px]">{own.length ? <span className="num signed font-bold text-olive-ink">+{got.toLocaleString("he-IL")}</span> : <span className="text-mute">שוב</span>}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {(a.notes || a.companions) && (
          <section className="rounded-[26px] bg-cream px-5 py-4">
            {a.companions && <p className="text-[14px] text-mute">עם {a.companions}</p>}
            {a.notes && <p className="mt-1 whitespace-pre-wrap text-[16px] leading-relaxed text-ink">{a.notes}</p>}
          </section>
        )}

        {a.photoIds.length > 0 && (
          <section className="grid grid-cols-3 gap-1.5 overflow-hidden rounded-[24px]">
            {a.photoIds.map((p) => (
              <PhotoThumb key={p} id={p} className="aspect-square w-full object-cover" />
            ))}
          </section>
        )}

        </div>
        <div className="grid gap-3">
        {card && (segs.length > 0 || trackLL) && (
          <section id="share" className="mt-6 scroll-mt-6">
            <h2 className="mb-3 text-[1.35rem] text-slate">כרטיס שיתוף</h2>
            <div className="mb-4">
              <ShareWithFriends a={{ local_id: a.id, title: card!.trailName, sub: card!.segmentsLine, date: a.date, km: distance != null ? +distance.toFixed(1) : null, points: points || null }} />
            </div>
            <ShareStudio data={card} photoIds={a.photoIds} trailPhoto={heroTrail?.photo ?? null} fileBase={`el-borot-hamayim-${a.date}`} />
          </section>
        )}

        {/* Manage */}
        <section className="mt-6 overflow-hidden rounded-[26px] bg-cream">
          <button className="flex min-h-[56px] w-full items-center gap-3 px-5 text-start text-[15.5px] font-semibold text-slate" onClick={() => setMode("edit")}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" /></svg>
            עריכת הטיול
          </button>
          {!confirmDel ? (
            <button className="flex min-h-[56px] w-full items-center gap-3 border-t border-rule px-5 text-start text-[15.5px] font-semibold text-red" onClick={() => setConfirmDel(true)}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 7h14M10 11v6m4-6v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></svg>
              מחיקת הטיול
            </button>
          ) : (
            <div className="border-t border-rule bg-blush px-5 py-4" role="alertdialog" aria-label="אישור מחיקה">
              <p className="text-[14.5px] font-semibold text-slate">למחוק את הטיול? המוצ׳ילות יחושבו מחדש.</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  className="btn min-h-[48px] bg-red text-white"
                  onClick={() => {
                    a.photoIds.forEach((p) => deletePhoto(p));
                    actions.deleteActivity(a.id);
                    router.replace("/journal");
                  }}
                >
                  מחיקה
                </button>
                <button className="btn min-h-[48px] bg-white text-slate" onClick={() => setConfirmDel(false)}>
                  ביטול
                </button>
              </div>
            </div>
          )}
        </section>
        </div>
      </div>
    </article>
  );
}

function JStat({ label, more, value, tone }: { label: string; more?: string | null; value: string; tone: string }) {
  return (
    <div className={`flex min-w-0 flex-col-reverse rounded-[22px] px-1 py-3.5 text-center text-white ${tone}`}>
      <dt className="mt-1.5 text-[12px] min-[360px]:text-[12.5px] text-white">
        {label}
        {more && <span className="block text-[11.5px] leading-snug">{more}</span>}
      </dt>
      <dd className="num signed text-[1.4rem] leading-none">{value}</dd>
    </div>
  );
}

function JournalHero({ trail, onBack, children }: { trail: import("@/lib/types").Trail | null; onBack: () => void; children: React.ReactNode }) {
  const tone = usePhotoTone(trail?.photo?.small ?? trail?.photo?.url);
  return (
    <header className="relative h-[42vh] min-h-[280px] max-h-[440px] overflow-hidden rounded-b-[36px] lg:-mt-16" style={{ background: tone }}>
      {trail?.photo && <TrailArt t={trail} className="absolute inset-0" blaze={false} eager />}
      <div className="absolute inset-0" style={{ background: `linear-gradient(to bottom, rgba(0,0,0,.25) 0%, transparent 25%, color-mix(in srgb, ${tone} 35%, transparent) 55%, ${tone} 100%)` }} />
      <button onClick={onBack} className="glass-dark absolute top-[calc(var(--safe-top)+0.75rem)] right-4 z-[2] grid h-11 w-11 place-items-center rounded-full lg:top-20" aria-label="ליומן">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 5l7 7-7 7" />
        </svg>
      </button>
      <div className="absolute inset-x-0 bottom-0 z-[1] px-5 pb-8">{children}</div>
      <PhotoCredit photos={[trail?.photo]} className="absolute bottom-3 left-4 z-[2]" />
    </header>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<p className="p-8 text-mute">טוען…</p>}>
      <ActivityView />
    </Suspense>
  );
}
