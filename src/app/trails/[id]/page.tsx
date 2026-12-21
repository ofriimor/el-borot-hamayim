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
    <article className="pb-36 lg:pb-12">
      <Hero trail={trail} onBack={() => (history.length > 1 ? router.back() : router.push("/trails"))} />

      <div className="relative z-[1] -mt-8 rounded-t-[32px] bg-paper">
       <div className="max-w-3xl mx-auto px-5 lg:px-6 pt-6">
        <h1 className="text-[2.05rem] leading-[1.08] text-slate">{trail.nameHe}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-mute">
          <span>{regionText(trail)}</span>
          {trail.multiDay && <span>· רב־יומי</span>}
          {!single && <span>· {trail.segments.length} מקטעים</span>}
          {diff && <span className="rounded-full bg-sand px-2.5 py-0.5 text-[12.5px] font-semibold text-slate">{diff}</span>}
        </div>

        {/* Key facts — only what is known */}
        <section aria-label="נתוני המסלול" className="mt-5 border-y border-rule py-5">
          <dl className="grid grid-cols-2 gap-x-5 gap-y-5">
            {dist && <Fact label="אורך המסלול" value={formatKm(dist.km, dist.km < 20 ? 1 : 0)} unit="ק״מ" note={QUALITY_LABEL[dist.q]} big />}
            {gain && <Fact label="עלייה מצטברת" value={gain.m.toLocaleString("he-IL")} unit="מ׳" note={QUALITY_LABEL[gain.q]} big />}
            {duration && <Fact label="זמן הליכה" value={duration.replace(/^כ־/, "")} note={!o.durationNote ? "אומדן" : undefined} big={duration.length < 14} />}
            {loop != null && <Fact label="סוג מסלול" value={loop ? "מעגלי" : "קווי"} big />}
          </dl>
          {markingSteps.length > 0 && (
            <div className="mt-5 flex items-center gap-3">
              <h2 className="text-[13px] font-semibold text-mute">סימון</h2>
              <TrailMarkingFlow steps={markingSteps} />
            </div>
          )}
        </section>

        {/* Backpacks: expected vs earned, and how it's computed */}
        <section aria-label="מוצ׳ילות" className="mt-5 rounded-[26px] tile-sky text-slate p-5">
          <div className="flex items-center gap-4">
            <Backpack size={52} muted={allDone} />
            <div className="flex-1 leading-tight">
              <div className="text-[13px] font-bold text-slate/65">{allDone ? "נאספו במסלול" : earned ? "נותרו לאסוף" : "תקבלו בסימון"}</div>
              <div className="num signed text-[2.2rem] leading-none mt-1">{allDone ? earned.toLocaleString("he-IL") : `+${potential.toLocaleString("he-IL")}`}</div>
            </div>
            {!single && (
              <div className="text-end leading-tight">
                <div className="num text-[1.6rem]">{pct}%</div>
                <div className="text-[12px] text-slate/65">
                  {b.done}/{b.total} מקטעים
                </div>
              </div>
            )}
          </div>
          {!single && b.total > 0 && (
            <div className="mt-4 h-1.5 rounded-full bg-white/50 overflow-hidden" aria-hidden="true">
              <div className="h-full rounded-full bg-water" style={{ width: `${pct}%` }} />
            </div>
          )}
          {trailValue(trail) === 0 ? (
            <p className="mt-3 text-[13px] text-slate/70">אין עדיין אורך למסלול, ולכן אין ניקוד.</p>
          ) : br ? (
            <>
              <button className="mt-3 min-h-[40px] text-[13px] font-semibold text-olive-ink underline underline-offset-4" aria-expanded={howScored} onClick={() => setHowScored((v) => !v)}>
                איך זה מחושב
              </button>
              {howScored && (
                <p className="text-[13px] leading-relaxed text-slate/80">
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
        <MoreInfo trail={trail} />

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
                <button className="min-h-[44px] px-2 text-[14px] font-bold text-olive-ink" onClick={() => setPicking(new Set())}>
                  כמה מקטעים בטיול אחד
                </button>
              )}
            </div>
            <ol className="mt-2 card divide-y divide-rule overflow-hidden">
              {trail.segments.map((s) => {
                const done = completed.has(s.id);
                const sk = segmentKm(s, trail);
                const q = kmQ(s);
                const sc = scoreFor(s, trail).total;
                const d = segmentDifficulty(s, trail);
                const picked = picking?.has(s.id);
                return (
                  <li key={s.id} className={`flex items-center gap-3 px-4 py-3 ${sel.segmentId === s.id ? "bg-sand" : ""}`}>
                    <span className={`num grid h-9 w-9 shrink-0 place-items-center rounded-full text-[15px] ${done ? "bg-water text-white" : "bg-sand text-slate"}`} aria-label={done ? `מקטע ${s.n}, הושלם` : `מקטע ${s.n}`}>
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
            {allDone ? "הושלם ✓ · רישום טיול חוזר" : "סימון שעשיתי"}
          </button>
        ) : !allDone ? (
          <button className="btn btn-primary flex-1 min-h-[54px]" onClick={() => setRecording({ ids: [], whole: true })}>
            השלמתי את כל השביל
          </button>
        ) : (
          <p className="flex-1 text-center text-[15px] font-semibold text-olive-ink py-3">השביל הושלם ✓</p>
        )}
        {trail.start && !picking && (
          <a className="btn btn-quiet bg-white/80 min-h-[54px] px-5" href={`https://waze.com/ul?ll=${coord(trail.start)}&navigate=yes`} target="_blank" rel="noopener noreferrer">
            ניווט
          </a>
        )}
       </div>
      </div>

      {recording && <CompletionSheet trail={trail} trails={trails} segmentIds={recording.ids} wholeTrail={recording.whole} completed={completed} onClose={() => setRecording(null)} />}
    </article>
  );
}

function Hero({ trail, onBack }: { trail: Trail; onBack: () => void }) {
  const photo = !!trail.photo;
  const outline = trail.lines.length ? trail.lines : trail.shape ?? [];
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
    <header className={`relative h-[56vh] min-h-[340px] max-h-[600px] ${photo ? "" : "tile-sky"} lg:-mt-16`}>
      {photo ? (
        <TrailArt t={trail} className="absolute inset-0" blaze={false} />
      ) : outline.length ? (
        // No photo found near this route: its own outline on sky — never a stand-in image of another place.
        <div className="absolute inset-x-10 top-[calc(var(--safe-top)+4.5rem)] bottom-[22%]" aria-hidden="true">
          <RouteGlyph lines={outline} stroke="#DF4E53" className="h-full w-full" />
        </div>
      ) : null}
      <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/30 to-transparent" />
      <div className="absolute inset-x-4 top-[calc(var(--safe-top)+0.75rem)] lg:top-20 z-[2] flex items-center justify-between">
        <button onClick={onBack} className="glass grid h-11 w-11 place-items-center rounded-full text-slate" aria-label="חזרה">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
        <button onClick={share} className="glass grid h-11 min-w-11 place-items-center rounded-full px-3 text-slate" aria-label="שיתוף המסלול">
          {copied ? (
            <span className="text-[13px] font-semibold">הקישור הועתק</span>
          ) : (
            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v6a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-6" />
            </svg>
          )}
        </button>
      </div>
      {photo && trail.photo && (
        <a href={trail.photo.page ?? trail.photo.url} target="_blank" rel="noreferrer" className="absolute bottom-10 left-4 z-[2] max-w-[60%] truncate rounded-full bg-black/25 px-2.5 py-1 text-[10.5px] text-white/90 backdrop-blur">
          📷 {trail.photo.credit}
        </a>
      )}
    </header>
  );
}

function Fact({ label, value, unit, note, big }: { label: string; value: string | null; unit?: string; note?: string; big?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12.5px] font-medium text-mute">{label}</dt>
      <dd className="mt-1">
        {value == null ? (
          <span className="text-[15px] text-faint">לא זמין</span>
        ) : (
          <>
            <span className={big ? "num text-[1.55rem] leading-none text-slate" : "text-[1.08rem] font-semibold leading-tight text-slate"}>{value}</span>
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

/** Outbound links to the big Israeli trail sites — we link, we don't copy their content. */
function MoreInfo({ trail }: { trail: Trail }) {
  const q = encodeURIComponent(trail.nameHe);
  const links = [
    { l: "למטייל", u: `https://www.google.com/search?q=${q}+site%3Alametayel.co.il` },
    { l: "טיולי", u: `https://www.google.com/search?q=${q}+site%3Atiuli.com` },
    { l: "רשות הטבע והגנים", u: `https://www.google.com/search?q=${q}+site%3Aparks.org.il` },
  ];
  return (
    <section className="mt-7" aria-label="עוד על המסלול">
      <h2 className="text-[1.25rem] text-slate">עוד על המסלול</h2>
      <p className="mt-1 text-[13px] text-mute">תיאור מלא, תמונות ועדכונים באתרי הטיולים:</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {links.map((x) => (
          <a key={x.l} href={x.u} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 min-h-[42px] text-[14px] font-semibold text-slate shadow-[inset_0_0_0_1px_rgba(46,36,29,.1)]">
            {x.l}
            <span aria-hidden="true">↗</span>
          </a>
        ))}
      </div>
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
    <div className="flex flex-wrap items-center gap-2 rounded-[18px] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(46,36,29,.05),inset_0_0_0_1px_rgba(46,36,29,.06)]">
      <div className="min-w-0 flex-1 basis-40">
        <div className="text-[15px] font-bold text-slate">{title}</div>
        <div className="num text-[12px] text-mute" dir="ltr">
          {coord(p)}
        </div>
      </div>
      <a className="rounded-full bg-sky-soft px-3.5 min-h-[40px] inline-flex items-center text-[13px] font-semibold text-slate" href={`https://waze.com/ul?ll=${coord(p)}&navigate=yes`} target="_blank" rel="noopener noreferrer">
        Waze
      </a>
      <a className="rounded-full bg-sky-soft px-3.5 min-h-[40px] inline-flex items-center text-[13px] font-semibold text-slate" href={`https://maps.apple.com/?daddr=${coord(p)}`} target="_blank" rel="noopener noreferrer">
        Apple Maps
      </a>
    </div>
  );
}
