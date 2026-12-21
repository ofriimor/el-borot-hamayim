"use client";
import Link from "next/link";
import { useMemo } from "react";
import { ProgressBar, TrailMap } from "@/components/bits";
import ProgressRing from "@/components/ProgressRing";
import { useSession } from "@/lib/social";
import { ACH_TONE } from "@/components/AchievementToast";
import { Backpack } from "@/components/brand";
import { computeAchievements, nextMilestone } from "@/lib/achievements";
import { REGION_ORDER, REGION_TONE } from "@/lib/regions";
import { REGION_LABEL, useProgress, useTrailData } from "@/lib/data";
import { formatKm, trackDistanceKm } from "@/lib/geo";
import { heDate } from "@/lib/shareCard";
import { segmentKm } from "@/lib/rewards";
import { useAppState } from "@/lib/store";
import type { Activity, Region } from "@/lib/types";

function activityKm(a: Activity, segKm: (id: string) => number) {
  if (a.distanceKm != null) return a.distanceKm;
  if (a.track) return trackDistanceKm(a.track);
  return a.segmentIds.reduce((s, id) => s + segKm(id), 0);
}

export default function ProfilePage() {
  const { data } = useTrailData();
  const { activities } = useAppState();
  const trails = useMemo(() => data?.trails ?? [], [data]);
  const p = useProgress(trails, activities);
  const achievements = useMemo(() => computeAchievements(trails, activities, p), [trails, activities, p]);

  const segKmMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of trails) for (const s of t.segments) m.set(s.id, segmentKm(s, t) ?? 0);
    return m;
  }, [trails]);
  const segKm = (id: string) => segKmMap.get(id) ?? 0;

  const totals = useMemo(() => {
    const km = activities.reduce((s, a) => s + activityKm(a, segKm), 0);
    const min = activities.reduce((s, a) => s + (a.durationMin ?? 0), 0);
    return { km, min };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activities, segKmMap]);

  const years = useMemo(() => {
    const m = new Map<string, { km: number; hikes: number; min: number }>();
    for (const a of activities) {
      const y = a.date.slice(0, 4);
      const v = m.get(y) ?? { km: 0, hikes: 0, min: 0 };
      v.km += activityKm(a, segKm);
      v.hikes += 1;
      v.min += a.durationMin ?? 0;
      m.set(y, v);
    }
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activities, segKmMap]);

  const months = useMemo(() => {
    const now = new Date();
    const list: { key: string; label: string; km: number; n: number }[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      list.push({ key, label: d.toLocaleDateString("he-IL", { month: "short" }), km: 0, n: 0 });
    }
    for (const a of activities) {
      const m = list.find((x) => x.key === a.date.slice(0, 7));
      if (m) {
        m.km += activityKm(a, segKm);
        m.n++;
      }
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activities, segKmMap]);
  const maxMonth = Math.max(1, ...months.map((m) => m.km));

  const inProgress = trails
    .map((t) => ({ t, b: p.byTrail.get(t.id)! }))
    .filter((x) => x.b.done > 0)
    .sort((a, b) => b.b.done / b.b.total - a.b.done / a.b.total);

  const byRegion = useMemo(() => {
    const m = new Map<Region, { done: number; total: number }>();
    for (const t of trails) {
      if (!t.region) continue;
      const b = p.byTrail.get(t.id)!;
      const v = m.get(t.region) ?? { done: 0, total: 0 };
      v.done += b.done;
      v.total += b.total;
      m.set(t.region, v);
    }
    return [...m.entries()].sort((a, b) => b[1].done - a[1].done);
  }, [trails, p]);

  const doneTrails = useMemo(() => trails.filter((t) => t.segments.some((s) => p.completedSegments.has(s.id))), [trails, p]);
  const earned = achievements.filter((a) => a.earned).length;

  const session = useSession();
  const name = session.profile?.display_name || "המטייל/ת";
  const gainTotal = p.ledger.reduce((s2, tx) => s2 + (tx.breakdown.gainM ?? 0), 0);
  const next = nextMilestone(achievements);
  const ring = REGION_ORDER.filter((r) => r !== "national" && trails.some((t) => t.region === r)).map((r) => ({ key: r, on: p.regionsVisited.has(r), color: REGION_TONE[r].bg }));
  const unlocked = achievements.filter((a) => a.earned).sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const upcoming = achievements.filter((a) => !a.earned);

  return (
    <div className="max-w-5xl mx-auto">
      <h1 className="sr-only">הדרכון שלי</h1>

      {/* Identity + backpack ring, on Deep Water */}
      <section className="bg-slate text-paper pt-[calc(var(--safe-top)+1.25rem)] lg:pt-8 pb-8 lg:rounded-b-[32px]">
        <div className="px-[var(--page-x)] lg:px-8 flex items-center gap-3.5">
          <Avatar name={name} url={session.profile?.avatar_url ?? null} />
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-bold text-paper/60">הדרכון של</div>
            <div className="font-display text-[1.5rem] leading-tight truncate">{name}</div>
          </div>
          <Link href="/social" className="shrink-0 rounded-full bg-paper/10 px-4 min-h-[42px] inline-flex items-center text-[14px] font-bold">
            {session.user ? "חברים וחדרים" : "התחברות"}
          </Link>
        </div>

        <div className="mt-6">
          <ProgressRing total={p.totalPoints} regions={ring} />
        </div>

        <dl className="mt-6 mx-[var(--page-x)] lg:mx-8 grid grid-cols-2 sm:grid-cols-4 gap-px overflow-hidden rounded-[20px] bg-paper/10">
          {[
            ["מסלולים שהושלמו", p.completedTrails.length.toLocaleString("he-IL"), ""],
            ["מקטעים", p.completedSegments.size.toLocaleString("he-IL"), ""],
            ["ק״מ שנחקרו", formatKm(p.completedKm, 0), ""],
            ["עלייה מצטברת", gainTotal.toLocaleString("he-IL"), "מ׳"],
          ].map(([l, v, u]) => (
            <div key={l} className="bg-slate px-4 py-3.5">
              <dd className="num text-[1.55rem] leading-none">
                {v}
                {u && <span className="ms-1 text-[13px] text-paper/60">{u}</span>}
              </dd>
              <dt className="mt-1 text-[12px] font-bold text-paper/65">{l}</dt>
            </div>
          ))}
        </dl>
        <p className="mt-3 px-[var(--page-x)] lg:px-8 text-[12px] text-paper/55">
          <span className="num">{p.completedTrails.length}</span> מתוך <span className="num">{trails.length}</span> המסלולים באפליקציה · <span className="num">{formatKm(totals.km, 0)}</span> ק״מ בכל הטיולים ביומן
        </p>
      </section>

      {/* Next milestone */}
      {next && (
        <section className="mx-[var(--page-x)] lg:mx-8 mt-6 rounded-[22px] bg-spring/45 p-4 flex items-center gap-4">
          <Backpack size={46} tone={ACH_TONE[next.id] ?? "red"} />
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-bold text-slate/70">היעד הבא</div>
            <div className="font-display text-[1.15rem] leading-tight text-slate">{next.title}</div>
            <div className="text-[13px] text-slate/80">{next.requirement}</div>
            <div className="mt-2 flex items-center gap-2">
              <ProgressBar value={next.progress} />
              <span className="shrink-0 text-[12px] font-bold text-slate">
                <span className="num">{next.current.toLocaleString("he-IL")}</span>/<span className="num">{next.target.toLocaleString("he-IL")}</span>
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Achievements: unlocked first (with date), then upcoming with their rule and progress */}
      <section className="mt-10 px-[var(--page-x)] lg:px-8" aria-labelledby="ach-h">
        <div className="flex items-baseline justify-between">
          <h2 id="ach-h" className="text-[1.6rem] text-slate">
            הישגים
          </h2>
          <span className="text-[13px] text-mute">
            <span className="num">{earned}</span> מתוך <span className="num">{achievements.length}</span>
          </span>
        </div>
        {unlocked.length > 0 && (
          <ul className="mt-4 flex gap-3 overflow-x-auto scroll-x pb-1">
            {unlocked.map((a) => (
              <li key={a.id} className="shrink-0 w-[132px] rounded-[20px] bg-white p-3 text-center shadow-[inset_0_0_0_1px_rgba(41,62,67,.06)]">
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-full" style={{ background: "#F1ECE3" }}>
                  <Backpack size={44} tone={ACH_TONE[a.id] ?? "red"} title={a.title} />
                </div>
                <div className="mt-2 font-display text-[0.98rem] leading-tight text-slate">{a.title}</div>
                {a.date && <div className="mt-1 text-[11px] text-mute">{heDate(a.date)}</div>}
              </li>
            ))}
          </ul>
        )}
        <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {upcoming.map((a) => (
            <li key={a.id} className="flex items-center gap-3 rounded-[18px] bg-white px-3.5 py-3 shadow-[inset_0_0_0_1px_rgba(41,62,67,.06)]">
              <Backpack size={34} muted tone={ACH_TONE[a.id] ?? "red"} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-[1rem] text-slate truncate">{a.title}</span>
                  <span className="shrink-0 text-[11.5px] font-bold text-mute">
                    <span className="num">{a.current.toLocaleString("he-IL")}</span>/<span className="num">{a.target.toLocaleString("he-IL")}</span>
                  </span>
                </div>
                <div className="text-[12.5px] text-mute leading-snug">{a.requirement}</div>
                <div className="mt-1.5">
                  <ProgressBar value={a.progress} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Personal map */}
      <section className="mt-14 sm:px-5 lg:px-0">
        <h2 className="px-5 sm:px-0 text-2xl text-slate">המפה שלי</h2>
        <div className="mt-4 relative h-[420px] sm:rounded-[22px] overflow-hidden bg-sand">
          {doneTrails.length ? (
            <TrailMap className="absolute inset-0" trails={doneTrails} completed={p.completedSegments} onlyCompleted showControls={false} />
          ) : (
            <div className="absolute inset-0 grid place-items-center text-center p-8 text-mute">
              מסלולים שתסמנו יופיעו כאן.
              <Link href="/" className="link mt-2 block">
                למפה
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Progress by trail & region */}
      <section className="mt-14 px-5 lg:px-0 grid gap-10 lg:grid-cols-2">
        <div>
          <h2 className="text-2xl text-slate">התקדמות לפי שביל</h2>
          {inProgress.length ? (
            <ul className="mt-4 grid gap-5">
              {inProgress.map(({ t, b }) => (
                <li key={t.id}>
                  <Link href={`/trails/${t.id}`} className="block group">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-display text-lg text-slate group-hover:text-red-ink">{t.nameHe}</span>
                      <span className="text-sm text-mute">
                        {b.total > 1 ? (
                          <>
                            <span className="num">{b.done}</span> מתוך <span className="num">{b.total}</span> מקטעים
                          </>
                        ) : (
                          "הושלם"
                        )}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <ProgressBar value={b.done / b.total} />
                      <span className="num text-sm text-mute w-12 text-left">{Math.round((b.done / b.total) * 100)}%</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-mute">עוד לא הושלמו מקטעים.</p>
          )}
        </div>
        <div>
          <h2 className="text-2xl text-slate">לפי אזור</h2>
          <p className="mt-1 text-[13px] text-mute">מקטעים שהושלמו מתוך כל המקטעים באזור</p>
          <ul className="mt-4 grid gap-4">
            {byRegion.map(([r, v]) => (
              <li key={r}>
                <div className="flex justify-between text-[15px]">
                  <span className="text-ink">{REGION_LABEL[r]}</span>
                  <span className="text-mute">
                    <span className="num">{v.done}</span>/<span className="num">{v.total}</span>
                  </span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-slate/10 overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${v.total ? Math.max(v.done ? 3 : 0, (v.done / v.total) * 100) : 0}%`, background: REGION_TONE[r].bg }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Stats */}
      <section className="mt-14 px-5 lg:px-0 grid gap-10 lg:grid-cols-2">
        <div>
          <h2 className="text-2xl text-slate">12 החודשים האחרונים</h2>
          <div className="mt-5 flex items-end gap-1.5 h-36" role="img" aria-label="קילומטרים לפי חודש">
            {months.map((m) => (
              <div key={m.key} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                <div
                  className={`w-full rounded-t-md ${m.km ? "bg-olive" : "bg-dune"}`}
                  style={{ height: `${m.km ? Math.max(6, (m.km / maxMonth) * 100) : 3}%` }}
                  title={`${m.label}: ${formatKm(m.km)} ק״מ, ${m.n} טיולים`}
                />
                <span className="text-[10px] text-faint">{m.label}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h2 className="text-2xl text-slate">לפי שנה</h2>
          {years.length ? (
            <table className="mt-4 w-full text-[15px]">
              <thead>
                <tr className="text-mute text-xs">
                  <th className="text-start font-bold pb-2">שנה</th>
                  <th className="text-start font-bold pb-2">טיולים</th>
                  <th className="text-start font-bold pb-2">ק״מ</th>
                  <th className="text-start font-bold pb-2">שעות</th>
                </tr>
              </thead>
              <tbody className="divide-y hairline">
                {years.map(([y, v]) => (
                  <tr key={y}>
                    <td className="py-2.5 num text-slate">{y}</td>
                    <td className="py-2.5 num">{v.hikes}</td>
                    <td className="py-2.5 num">{formatKm(v.km)}</td>
                    <td className="py-2.5 num">{(v.min / 60).toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="mt-3 text-mute">הסטטיסטיקה תתמלא עם הטיול הראשון ביומן.</p>
          )}
        </div>
      </section>

    </div>
  );
}


function Avatar({ name, url }: { name: string; url: string | null }) {
  if (url)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-paper/20" />;
  return (
    <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-red font-display text-[1.5rem] text-white ring-2 ring-paper/20" aria-hidden="true">
      {name.trim().charAt(0) || "מ"}
    </span>
  );
}
