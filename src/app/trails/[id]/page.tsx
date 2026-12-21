"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { EmptyState, RouteGlyph, TrailArt, TrailMap, regionText } from "@/components/bits";
import { Backpack } from "@/components/brand";
import CompletionSheet from "@/components/CompletionSheet";
import type { MapSelection } from "@/components/TrailMap";
import TrailMarkingFlow from "@/components/TrailMarkingFlow";
import { useProgress, useTrailData } from "@/lib/data";
import { trailDifficulties } from "@/lib/filters";
import { formatKm } from "@/lib/geo";
import { loadGeometry } from "@/lib/geometry";
import { DIFFICULTY_LABEL, potentialPoints, scoreFor, segmentDifficulty, segmentKm, trailValue } from "@/lib/rewards";
import { useAppState } from "@/lib/store";
import { distanceFact, durationText, gainFact, QUALITY_LABEL } from "@/lib/trailFacts";
import type { Segment, Trail } from "@/lib/types";

type Recording = { ids: string[]; whole: boolean } | null;

export default function TrailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, loading } = useTrailData();
  const { activities } = useAppState();
  const trails = useMemo(() => data?.trails ?? [], [data]);
  const progress = useProgress(trails, activities);
  const trail = trails.find((t) => t.id === id || t.aliases?.includes(id));
  const [sel, setSel] = useState<MapSelection>({ trailId: null, segmentId: null });
  const [lineState, setLineState] = useState<"idle" | "loading" | "failed">("idle");
  const [recording, setRecording] = useState<Recording>(null);
  const [picking, setPicking] = useState<Set<string> | null>(null);
  const [howScored, setHowScored] = useState(false);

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
  const o = trail.official;
  const diffs = o.difficulty ? [o.difficulty] : trailDifficulties(trail);
  const diff = diffs.length ? (diffs.length > 1 ? `${DIFFICULTY_LABEL[diffs[0]]} עד ${DIFFICULTY_LABEL[diffs[diffs.length - 1]]}` : DIFFICULTY_LABEL[diffs[0]]) : null;
  const loop: boolean | null = trail.startKind === "onroute" || o.circular === true ? true : trail.end ? false : null;
  const earned = trail.segments.reduce((a, s) => a + (progress.firstCompletion.get(s.id)?.points ?? 0), 0);
  const potential = potentialPoints(trail, completed);
  const firstSeg = trail.segments[0];
  const br = single ? scoreFor(firstSeg, trail) : null;
  const markingSteps = trail.marking ? [{ m: trail.marking }] : [];
  const desc = trail.description ?? null;
  const pct = b.total ? Math.round((b.done / b.total) * 100) : 0;

  function kmQ(s: Segment) {
    if (s.kmQuality) return s.kmQuality;
    if (s.officialKm != null) return "official";
    if (s.computedKm != null) return "geometry";
    return segmentKm(s, trail) != null ? "estimate" : null;
  }

  return (
    <article className="pb-28 lg:pb-12">
      <Hero trail={trail} onBack={() => (history.length > 1 ? router.back() : router.push("/trails"))} />

      <div className="relative z-[1] max-w-3xl mx-auto px-4 lg:px-6 -mt-10">
        {/* Key facts */}
        <section aria-label="נתוני המסלול" className="rounded-[24px] bg-white p-5 shadow-[0_8px_30px_rgba(41,62,67,.10)]">
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-5 gap-y-5">
            <Fact label="אורך המסלול" value={dist ? formatKm(dist.km, dist.km < 20 ? 1 : 0) : null} unit="ק״מ" note={dist ? QUALITY_LABEL[dist.q] : undefined} big />
            <Fact label="רמת קושי" value={diff} note={diff ? "רשמי" : undefined} />
            <Fact label="זמן הליכה משוער" value={duration} note={duration && !o.durationNote ? "אומדן" : undefined} />
            <Fact label="עלייה מצטברת" value={gain ? gain.m.toLocaleString("he-IL") : null} unit="מ׳" note={gain ? QUALITY_LABEL[gain.q] : undefined} big />
            <Fact label="סוג מסלול" value={loop == null ? null : loop ? "מעגלי" : "קווי"} />
            <Fact label="תוואי השטח" value={null} />
          </dl>

          <div className="mt-5 border-t border-rule pt-4">
            <h2 className="text-[13px] font-bold text-mute mb-2.5">סימון השבילים</h2>
            <TrailMarkingFlow steps={markingSteps} />
          </div>
        </section>

        {/* Backpacks: expected vs earned, and how it's computed */}
        <section aria-label="מוצ׳ילות" className="mt-4 rounded-[24px] bg-slate text-paper p-5">
          <div className="flex items-center gap-4">
            <Backpack size={52} muted={allDone} />
            <div className="flex-1 leading-tight">
              <div className="text-[13px] font-bold text-paper/70">{allDone ? "נאספו במסלול" : earned ? "נותרו לאסוף" : "תקבלו בסימון"}</div>
              <div className="num signed text-[2.2rem] leading-none mt-1">{allDone ? earned.toLocaleString("he-IL") : `+${potential.toLocaleString("he-IL")}`}</div>
            </div>
            {!single && (
              <div className="text-end leading-tight">
                <div className="num text-[1.6rem]">{pct}%</div>
                <div className="text-[12px] text-paper/70">
                  {b.done}/{b.total} מקטעים
                </div>
              </div>
            )}
          </div>
          {!single && b.total > 0 && (
            <div className="mt-4 h-1.5 rounded-full bg-paper/15 overflow-hidden" aria-hidden="true">
              <div className="h-full rounded-full bg-spring" style={{ width: `${pct}%` }} />
            </div>
          )}
          {trailValue(trail) === 0 ? (
            <p className="mt-3 text-[13px] text-paper/75">אין עדיין אורך למסלול, ולכן אין ניקוד.</p>
          ) : br ? (
            <>
              <button className="mt-3 min-h-[40px] text-[13px] font-bold text-spring" aria-expanded={howScored} onClick={() => setHowScored((v) => !v)}>
                איך זה מחושב
              </button>
              {howScored && (
                <p className="text-[13px] leading-relaxed text-paper/80">
                  <span className="num">{br.km}</span> ק״מ × 5 + <span className="num">{br.hours}</span> שעות משוערות × 6 + <span className="num">{br.gainM}</span> מ׳ עלייה ÷ 50, כפול{" "}
                  <span className="num">{br.multiplier}</span> ({br.difficulty ? DIFFICULTY_LABEL[br.difficulty] : "קושי לא ידוע"}).
                  {br.provisional && " ניקוד זמני — חסרים נתונים, ולכן הוא שמרני."} מוצ׳ילות ניתנות רק בפעם הראשונה.
                </p>
              )}
            </>
          ) : null}
        </section>

        {/* Description: only from real sources */}
        {(desc || trail.wiki) && (
          <section className="mt-8">
            <h2 className="text-[1.45rem] text-slate">על המסלול</h2>
            {desc && <p className="mt-2 text-[16px] leading-relaxed text-ink">{desc}</p>}
            {trail.wiki && (
              <p className="mt-2 text-[16px] leading-relaxed text-ink">
                {trail.wiki.t}{" "}
                <a className="link text-[13px] whitespace-nowrap" href={trail.wiki.src} target="_blank" rel="noopener noreferrer">
                  מתוך ויקיפדיה (CC BY-SA)
                </a>
              </p>
            )}
          </section>
        )}

        <Characteristics trail={trail} loop={loop} />

        {/* Map */}
        <section className="mt-8" aria-label="מפת המסלול">
          <h2 className="text-[1.45rem] text-slate">המסלול במפה</h2>
          <div className="mt-3 relative h-[46vh] min-h-[280px] max-h-[460px] rounded-[22px] overflow-hidden bg-sand">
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
          <p className="mt-2 text-[12px] text-mute">כיוון ההליכה לא מסומן — אין לו מקור מאומת.</p>
        </section>

        <Access trail={trail} loop={loop} />

        {/* Segments */}
        {!single && (
          <section className="mt-8">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[1.45rem] text-slate">המקטעים</h2>
              {picking ? (
                <button className="min-h-[44px] px-2 text-[14px] font-bold text-mute" onClick={() => setPicking(null)}>
                  ביטול
                </button>
              ) : (
                <button className="min-h-[44px] px-2 text-[14px] font-bold text-red-ink" onClick={() => setPicking(new Set())}>
                  כמה מקטעים בטיול אחד
                </button>
              )}
            </div>
            <ol className="mt-2 rounded-[22px] bg-white divide-y divide-rule overflow-hidden shadow-[inset_0_0_0_1px_rgba(41,62,67,.06)]">
              {trail.segments.map((s) => {
                const done = completed.has(s.id);
                const sk = segmentKm(s, trail);
                const q = kmQ(s);
                const sc = scoreFor(s, trail).total;
                const d = segmentDifficulty(s, trail);
                const picked = picking?.has(s.id);
                return (
                  <li key={s.id} className={`flex items-center gap-3 px-4 py-3 ${sel.segmentId === s.id ? "bg-sand" : ""}`}>
                    <span className={`num grid h-9 w-9 shrink-0 place-items-center rounded-full text-[15px] ${done ? "bg-olive text-white" : "bg-sand text-slate"}`} aria-label={done ? `מקטע ${s.n}, הושלם` : `מקטע ${s.n}`}>
                      {s.n}
                    </span>
                    <button className="min-w-0 flex-1 text-start min-h-[44px]" onClick={() => setSel(s.lines.length ? { trailId: trail.id, segmentId: s.id } : { trailId: null, segmentId: null })}>
                      <div className="truncate text-[15.5px] font-semibold text-ink">{s.nameHe}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[13px] text-mute">
                        {sk != null && (
                          <span>
                            {q === "estimate" && "~"}
                            <span className="num">{formatKm(sk)}</span> ק״מ{q === "estimate" && " (אומדן)"}
                          </span>
                        )}
                        {d && <span>· {DIFFICULTY_LABEL[d]}</span>}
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
                        ✓
                      </button>
                    ) : (
                      <button
                        onClick={() => setRecording({ ids: [s.id], whole: false })}
                        aria-label={`${done ? "רישום טיול חוזר" : "סימון שעשיתי"}: ${s.nameHe}`}
                        className={`shrink-0 rounded-full px-4 min-h-[44px] min-w-[64px] text-[13px] font-bold ${done ? "bg-sand text-slate" : "bg-red text-white"}`}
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
      </div>

      {/* Primary action, docked above the bottom navigation so it is never covered */}
      <div className="fixed inset-x-0 z-sheet px-4 pb-3 pt-6 bg-gradient-to-t from-paper via-paper/90 to-transparent lg:static lg:bg-none lg:max-w-3xl lg:mx-auto lg:px-6 lg:pt-6" style={{ bottom: "var(--nav-total)" }}>
        {picking ? (
          <button className="btn btn-accent w-full min-h-[54px]" disabled={!picking.size} onClick={() => (setRecording({ ids: [...picking], whole: false }), setPicking(null))}>
            {picking.size ? `סימון ${picking.size} מקטעים כטיול אחד` : "בחרו מקטעים"}
          </button>
        ) : single ? (
          <button className={`btn w-full min-h-[54px] text-[1.05rem] ${allDone ? "bg-white text-slate shadow-[inset_0_0_0_1.5px_rgba(41,62,67,.15)]" : "btn-accent"}`} onClick={() => setRecording({ ids: [firstSeg.id], whole: false })}>
            {allDone ? "הושלם ✓ · רישום טיול חוזר" : "סימון שעשיתי"}
          </button>
        ) : !allDone ? (
          <button className="btn btn-primary w-full min-h-[54px]" onClick={() => setRecording({ ids: [], whole: true })}>
            השלמתי את כל השביל
          </button>
        ) : (
          <p className="text-center text-[15px] font-bold text-olive-ink py-3">השביל הושלם ✓</p>
        )}
      </div>

      {recording && <CompletionSheet trail={trail} trails={trails} segmentIds={recording.ids} wholeTrail={recording.whole} completed={completed} onClose={() => setRecording(null)} />}
    </article>
  );
}

function Hero({ trail, onBack }: { trail: Trail; onBack: () => void }) {
  const photo = !!trail.photo;
  const outline = trail.lines.length ? trail.lines : trail.shape ?? [];
  return (
    <header className={`relative ${photo ? "h-[58vh] min-h-[360px] max-h-[620px]" : "h-[44vh] min-h-[300px] max-h-[440px] bg-slate"} lg:-mt-16`}>
      {photo ? (
        <TrailArt t={trail} className="absolute inset-0" credit blaze={false} />
      ) : outline.length ? (
        // No verified photo: the route's own outline on Deep Water — never a stand-in image of another place.
        <div className="absolute inset-x-8 top-[calc(var(--safe-top)+3.5rem)] bottom-[38%]" aria-hidden="true">
          <RouteGlyph lines={outline} stroke="#DA525D" className="h-full w-full" />
        </div>
      ) : null}
      <div
        className="absolute inset-0"
        style={{
          background: photo
            ? "linear-gradient(180deg, rgba(20,26,29,.45) 0%, rgba(20,26,29,0) 22%, rgba(20,26,29,0) 45%, rgba(20,26,29,.55) 75%, rgba(250,248,244,1) 100%)"
            : "linear-gradient(180deg, rgba(41,62,67,0) 60%, rgba(250,248,244,1) 100%)",
        }}
      />
      <button onClick={onBack} className="glass-dark absolute top-[calc(var(--safe-top)+0.75rem)] lg:top-20 right-4 rounded-full px-4 min-h-[44px] text-[14px] font-bold z-[2]">
        חזרה
      </button>
      <div className="absolute inset-x-0 bottom-14 max-w-3xl mx-auto px-5 lg:px-6">
        <p className={`text-[14px] font-bold ${photo ? "text-white/85" : "text-paper/75"}`}>
          {regionText(trail)}
          {trail.multiDay && " · רב־יומי"}
        </p>
        <h1 className="mt-1 text-[2.6rem] leading-[1.02] text-white" style={{ textShadow: "0 2px 18px rgba(0,0,0,.25)" }}>
          {trail.nameHe}
        </h1>
      </div>
    </header>
  );
}

function Fact({ label, value, unit, note, big }: { label: string; value: string | null; unit?: string; note?: string; big?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] font-bold text-mute">{label}</dt>
      <dd className="mt-1">
        {value == null ? (
          <span className="text-[15px] text-faint">לא זמין</span>
        ) : (
          <>
            <span className={big ? "num text-[1.7rem] leading-none text-slate" : "text-[1.08rem] font-bold leading-tight text-slate"}>{value}</span>
            {unit && <span className="ms-1 text-[13px] text-mute">{unit}</span>}
          </>
        )}
        {note && value != null && <div className="mt-0.5 text-[11px] font-semibold text-faint">{note}</div>}
      </dd>
    </div>
  );
}

function Characteristics({ trail, loop }: { trail: Trail; loop: boolean | null }) {
  const tags: string[] = [];
  if (loop === false) tags.push("נדרשת הקפצת רכבים או חזרה באותה דרך");
  if (trail.multiDay) tags.push("מסלול רב־יומי");
  if (trail.official.seasons?.length) tags.push(`עונה מומלצת: ${trail.official.seasons.join(", ")}`);
  if (!tags.length) return null;
  return (
    <section className="mt-6">
      <ul className="flex flex-wrap gap-2">
        {tags.map((t) => (
          <li key={t} className="rounded-full bg-sand px-3.5 py-2 text-[14px] font-semibold text-slate">
            {t}
          </li>
        ))}
      </ul>
    </section>
  );
}

const coord = (p: [number, number]) => `${p[1].toFixed(5)},${p[0].toFixed(5)}`;

function Access({ trail, loop }: { trail: Trail; loop: boolean | null }) {
  const start = trail.start ?? null;
  if (!start) return null;
  const startName = trail.startKind === "access" ? "נקודת גישה ממופה" : loop ? "נקודה על המסלול המעגלי" : "תחילת המסלול";
  return (
    <section className="mt-8" aria-label="איך מגיעים">
      <h2 className="text-[1.45rem] text-slate">איך מגיעים</h2>
      <div className="mt-3 grid gap-3">
        <Place title={startName} p={start} />
        {trail.end && <Place title="סוף המסלול" p={trail.end} />}
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-mute">הנקודות לקוחות מקו המסלול ב־OpenStreetMap. חניה, דרך גישה ותחבורה ציבורית לא מאומתות — בדקו שהדרך פתוחה ומותרת לנסיעה לפני היציאה.</p>
    </section>
  );
}

function Place({ title, p }: { title: string; p: [number, number] }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-[18px] bg-white px-4 py-3 shadow-[inset_0_0_0_1px_rgba(41,62,67,.07)]">
      <div className="min-w-0 flex-1 basis-40">
        <div className="text-[15px] font-bold text-slate">{title}</div>
        <div className="num text-[12px] text-mute" dir="ltr">
          {coord(p)}
        </div>
      </div>
      <a className="rounded-full bg-sand px-3.5 min-h-[40px] inline-flex items-center text-[13px] font-bold text-slate" href={`https://waze.com/ul?ll=${coord(p)}&navigate=yes`} target="_blank" rel="noopener noreferrer">
        Waze
      </a>
      <a className="rounded-full bg-sand px-3.5 min-h-[40px] inline-flex items-center text-[13px] font-bold text-slate" href={`https://maps.apple.com/?daddr=${coord(p)}`} target="_blank" rel="noopener noreferrer">
        Apple Maps
      </a>
    </div>
  );
}
