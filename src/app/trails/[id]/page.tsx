"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useOpenTrail } from "@/lib/openTrail";
import { useEffect, useMemo, useState } from "react";
import { EmptyState, RouteGlyph, TrailArt, TrailMap, regionText } from "@/components/bits";
import { Backpack } from "@/components/brand";
import CompletionSheet from "@/components/CompletionSheet";
import type { MapSelection } from "@/components/TrailMap";
import TrailDetails, { trailLoop } from "@/components/TrailDetails";
import { HeartButton } from "@/components/Heart";
import { useProgress, useTrailData } from "@/lib/data";
import { heightsOf, segmentGrade, trailGrade } from "@/lib/difficulty";
import { DifficultyTag } from "@/components/Difficulty";
import ElevationProfile from "@/components/ElevationProfile";
import { formatKm } from "@/lib/geo";
import { loadGeometry } from "@/lib/geometry";
import { potentialPoints, scoreFor, segmentKm, trailValue } from "@/lib/rewards";
import { usePhotoTone } from "@/lib/photoTone";
import { useAppState } from "@/lib/store";
import { distanceFact, durationText, gainFact, QUALITY_LABEL, splitFact } from "@/lib/trailFacts";
import type { Segment, Trail } from "@/lib/types";

type Recording = { ids: string[]; whole: boolean } | null;

export default function TrailPage() {
  const { id } = useParams<{ id: string }>();
  const { close } = useOpenTrail();
  const { data, loading } = useTrailData();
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
  if (!trail)
    return (
      <EmptyState title="המסלול לא נמצא" body="ייתכן שהקישור שגוי.">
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
  const gain = gainFact(trail);
  const duration = durationText(trail);
  const grade = trailGrade(trail);
  const selSeg = sel.segmentId ? trail.segments.find((s) => s.id === sel.segmentId) ?? null : null;
  const segHeights = selSeg && !single ? heightsOf(trail, selSeg) : null;
  const heights = segHeights ?? heightsOf(trail);
  const loop = trailLoop(trail);
  const earned = trail.segments.reduce((a, s) => a + (progress.firstCompletion.get(s.id)?.points ?? 0), 0);
  const potential = potentialPoints(trail, completed);
  const firstSeg = trail.segments[0];
  const pct = b.total ? Math.round((b.done / b.total) * 100) : 0;

  function kmQ(s: Segment) {
    if (s.kmQuality) return s.kmQuality;
    if (s.officialKm != null) return "official";
    if (s.computedKm != null) return "geometry";
    return segmentKm(s, trail) != null ? "estimate" : null;
  }

  return (
    <article className="pb-36 lg:pb-12">
      <Hero trail={trail} onBack={() => close(trail.id)}>
        <h1 className="text-[2.15rem] leading-[1.05] text-white drop-shadow-[0_2px_12px_rgba(0,0,0,.35)]">{trail.nameHe}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-white/80">
          <span>{regionText(trail)}</span>
          {!single && <span>· {trail.segments.length} מקטעים</span>}
          {grade && <span className="rounded-full bg-white/15 px-2.5 py-1 text-[12.5px] font-semibold text-white backdrop-blur"><DifficultyTag grade={grade} light /></span>}
        </div>
      </Hero>

      <div className="relative z-[1]">
       <div className="settle max-w-3xl mx-auto px-5 lg:px-6">
        {/* Key facts — only what is known */}
        <section aria-label="נתוני המסלול" className="-mt-2 grid grid-cols-3 rounded-[24px] bg-cream py-4 text-center shadow-[0_12px_30px_-14px_rgba(0,0,0,.35)]">
          <Fact label="אורך" value={dist ? formatKm(dist.km, dist.km < 20 ? 1 : 0) : null} unit="ק״מ" note={dist ? QUALITY_LABEL[dist.q] : undefined} />
          <Fact label="עלייה" value={gain ? gain.m.toLocaleString("he-IL") : null} unit="מ׳" />
          <Fact label="זמן הליכה" value={duration ? splitFact(duration).num : null} unit={duration ? splitFact(duration).unit : undefined} />
        </section>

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
                endpoints={{ start: trail.start ?? null, end: trail.end ?? null }}
              />
            ) : (
              <div className="absolute inset-0 grid place-items-center text-mute">{lineState === "loading" ? <span className="skeleton absolute inset-0" /> : "קו המסלול לא זמין כרגע"}</div>
            )}
          </div>
        </section>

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
              {trail.segments.map((s) => {
                const done = completed.has(s.id);
                const sk = segmentKm(s, trail);
                const q = kmQ(s);
                const sc = scoreFor(s, trail).total;
                const d = segmentGrade(s, trail);
                const up = heightsOf(trail, s)?.gain;
                const picked = picking?.has(s.id);
                return (
                  <li key={s.id} className={`flex items-center gap-3 px-4 py-3 ${sel.segmentId === s.id ? "bg-sand" : ""}`}>
                    <span className={`num grid h-9 w-9 shrink-0 place-items-center rounded-full text-[15px] ${done ? "bg-water text-white" : "bg-sand text-slate"}`} aria-label={done ? `מקטע ${s.n}, הושלם` : `מקטע ${s.n}`}>
                      {s.n}
                    </span>
                    <button className="min-w-0 flex-1 text-start min-h-[44px]" onClick={() => setSel(s.lines.length && sel.segmentId !== s.id ? { trailId: trail.id, segmentId: s.id } : { trailId: null, segmentId: null })}>
                      <div className="text-[15.5px] font-semibold leading-snug text-ink">{s.nameHe}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[13px] text-mute">
                        {sk != null && (
                          <span>
                            {q === "estimate" && "~"}
                            <span className="num">{formatKm(sk)}</span> ק״מ{q === "estimate" && " (אומדן)"}
                          </span>
                        )}
                        {up != null && (
                          <span>
                            · <span className="num">{up.toLocaleString("he-IL")}</span> מ׳ עלייה
                          </span>
                        )}
                        {d && <DifficultyTag grade={d} />}
                        {done ? (
                          <span className="font-bold text-olive-ink">· הושלם</span>
                        ) : (
                          sc > 0 && (
                            <span className="inline-flex items-center gap-0.5">
                              · <span className="num signed">+{sc}</span>
                              <Backpack size={14} />
                            </span>
                          )
                        )}
                      </div>
                    </button>
                    {picking ? (
                      <button
                        onClick={() =>
                          setPicking((p) => {
                            const n = new Set(p);
                            if (n.has(s.id)) n.delete(s.id);
                            else n.add(s.id);
                            return n;
                          })
                        }
                        aria-pressed={picked}
                        aria-label={`בחירה: ${s.nameHe}`}
                        className={`shrink-0 grid h-11 w-11 place-items-center rounded-full border-2 text-[15px] font-bold ${picked ? "bg-slate border-slate text-white" : "border-slate/25 text-transparent"}`}
                      >
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
                      </button>
                    ) : (
                      <button
                        onClick={() => setRecording({ ids: [s.id], whole: false })}
                        aria-label={`${done ? "רישום טיול חוזר" : "סימון שעשיתי"}: ${s.nameHe}`}
                        className={`shrink-0 rounded-full px-4 min-h-[44px] min-w-[64px] text-[13px] font-bold ${done ? "bg-sand text-slate" : "bg-slate text-white"}`}
                      >
                        {done ? "שוב" : "עשיתי"}
                      </button>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        <TrailDetails trail={trail} loop={loop} />

      </div>

       </div>
      {/* Primary action, docked above the bottom navigation so it is never covered */}
      <div className="fixed inset-x-3 z-sheet lg:static lg:max-w-3xl lg:mx-auto lg:px-6 lg:pt-6" style={{ bottom: "var(--nav-total)" }}>
       <div className="glass flex gap-2 rounded-full p-1.5 lg:bg-none lg:shadow-none lg:border-0 lg:p-0">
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

/** Full-bleed photo that melts into the page in the photo's own tone; the title sits on the melt. */
function Hero({ trail, onBack, children }: { trail: Trail; onBack: () => void; children: React.ReactNode }) {
  const photo = !!trail.photo;
  const outline = trail.lines.length ? trail.lines : trail.shape ?? [];
  const tone = usePhotoTone(trail.photo?.small ?? trail.photo?.url);
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = location.href;
    try {
      if (navigator.share) await navigator.share({ title: trail.nameHe, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }
    } catch {
      /* dismissed */
    }
  }
  return (
    <header className="relative lg:-mt-16" style={{ ["--tone" as string]: tone }}>
      <div className="relative h-[58vh] min-h-[360px] max-h-[620px]" style={{ background: photo ? tone : "var(--tone)" }}>
        {photo ? (
          <div data-trail-hero className="absolute inset-0 overflow-hidden">
            <TrailArt t={trail} className="absolute inset-0" blaze={false} eager />
          </div>
        ) : outline.length ? (
          // No photo found near this route: its own outline — never a stand-in image of another place.
          <div data-trail-hero className="absolute inset-x-10 top-[calc(var(--safe-top)+4.5rem)] bottom-[30%]" aria-hidden="true">
            <RouteGlyph lines={outline} stroke="#D34C5B" className="h-full w-full" />
          </div>
        ) : null}
        <div data-trail-ink className="absolute inset-0">
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/30 to-transparent" />
        {/* the melt: transparent → the photo's tone */}
        <div className="absolute inset-x-0 bottom-0 h-[75%]" style={{ background: `linear-gradient(to bottom, transparent 0%, color-mix(in srgb, ${tone} 18%, transparent) 25%, color-mix(in srgb, ${tone} 52%, transparent) 55%, color-mix(in srgb, ${tone} 85%, transparent) 82%, ${tone} 100%)` }} />
        <div className="absolute inset-x-4 top-[calc(var(--safe-top)+0.75rem)] lg:top-20 z-[2] flex items-center justify-between">
          <button onClick={onBack} className="glass-dark grid h-11 w-11 place-items-center rounded-full" aria-label="חזרה">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
          <button onClick={share} className="glass-dark grid h-11 min-w-11 place-items-center rounded-full px-3" aria-label="שיתוף המסלול">
            {copied ? (
              <span className="text-[13px] font-semibold">הקישור הועתק</span>
            ) : (
              <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v6a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-6" />
              </svg>
            )}
          </button>
        </div>
        <div className="absolute inset-x-0 bottom-0 z-[1] max-w-3xl mx-auto px-5 lg:px-6 pb-10">{children}</div>
        </div>
      </div>
      {/* tone → water-blue page */}
      <div aria-hidden="true" className="h-28 -mb-28" style={{ background: `linear-gradient(to bottom, ${tone}, transparent)` }} />
    </header>
  );
}

function Fact({ label, value, unit, note }: { label: string; value: string | null; unit?: string; note?: string }) {
  return (
    <div className="min-w-0 border-s border-rule first:border-0 px-1">
      <dt className="text-[12px] font-medium text-mute">{label}</dt>
      <dd className="mt-1">
        {value == null ? (
          <span className="num text-[1.3rem] text-faint">—</span>
        ) : (
          <>
            <span className="num signed text-[1.3rem] leading-none text-slate">{value}</span>
            {unit && <span className="ms-1 text-[12px] text-mute">{unit}</span>}
          </>
        )}
        {note && value != null && note !== "רשמי" && <div className="mt-0.5 text-[10.5px] font-semibold text-faint">{note}</div>}
      </dd>
    </div>
  );
}
