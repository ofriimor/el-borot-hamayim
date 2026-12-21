"use client";
import Link from "next/link";
import { useMemo } from "react";
import { EmptyState, TrailArt } from "@/components/bits";
import PhotoThumb from "@/components/PhotoThumb";
import { Backpack } from "@/components/brand";
import { buildIndex, useProgress, useTrailData } from "@/lib/data";
import { formatDuration, formatKm } from "@/lib/geo";
import { labelActivity } from "@/lib/journal";
import { segmentKm, sortActivities } from "@/lib/rewards";
import { heDate } from "@/lib/shareCard";
import { useAppState } from "@/lib/store";

const MONTHS = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"];

export default function JournalPage() {
  const { data } = useTrailData();
  const { activities } = useAppState();
  const trails = useMemo(() => data?.trails ?? [], [data]);
  const progress = useProgress(trails, activities);
  const index = useMemo(() => buildIndex(trails), [trails]);
  const sorted = useMemo(() => sortActivities(activities).reverse(), [activities]);
  const groups = useMemo(() => {
    const m = new Map<string, typeof sorted>();
    for (const a of sorted) m.set(a.date.slice(0, 7), [...(m.get(a.date.slice(0, 7)) ?? []), a]);
    return [...m.entries()];
  }, [sorted]);
  const pointsByAct = useMemo(() => {
    const m = new Map<string, number>();
    for (const tx of progress.ledger) m.set(tx.activityId, (m.get(tx.activityId) ?? 0) + tx.points);
    return m;
  }, [progress.ledger]);
  const kmOf = (segIds: string[]) => segIds.reduce((x, id) => {
    const e = index.get(id);
    return x + (e ? segmentKm(e.seg, e.trail) ?? 0 : 0);
  }, 0);
  const totalKm = sorted.reduce((x, a) => x + (a.distanceKm ?? kmOf(a.segmentIds)), 0);

  return (
    <div className="max-w-3xl mx-auto">
      <header className="px-[var(--page-x)] lg:px-8 pt-[calc(var(--safe-top)+1.25rem)] lg:pt-8 pb-2 flex items-center justify-between">
        <h1 className="text-[2.4rem] leading-none text-slate">היומן</h1>
        <Link href="/journal/new" className="btn btn-accent min-h-[44px]">
          רישום טיול
        </Link>
      </header>

      {activities.length > 0 && (
        <dl className="mx-[var(--page-x)] lg:mx-8 mt-4 grid grid-cols-3 rounded-[22px] bg-slate text-paper">
          {[
            ["טיולים", sorted.length.toLocaleString("he-IL")],
            ["ק״מ", formatKm(totalKm, 0)],
            ["מוצ׳ילות", progress.totalPoints.toLocaleString("he-IL")],
          ].map(([l, v], i) => (
            <div key={l} className={`px-4 py-4 text-center ${i ? "border-s border-paper/15" : ""}`}>
              <dd className="num text-[1.6rem] leading-none">{v}</dd>
              <dt className="mt-1 text-[12px] font-bold text-paper/70">{l}</dt>
            </div>
          ))}
        </dl>
      )}

      {!activities.length && (
        <EmptyState title="היומן מחכה לטיול הראשון" body="סמנו מסלול שעשיתם — מהמפה, מעמוד המסלול או מכאן.">
          <Link href="/trails" className="btn btn-accent">
            בחירת מסלול
          </Link>
        </EmptyState>
      )}

      {groups.map(([ym, acts]) => (
        <section key={ym} className="mt-8 px-[var(--page-x)] lg:px-8" aria-label={`${MONTHS[+ym.slice(5) - 1]} ${ym.slice(0, 4)}`}>
          <h2 className="text-[1.2rem] text-slate">
            {MONTHS[+ym.slice(5) - 1]} <span className="num text-mute">{ym.slice(0, 4)}</span>
          </h2>
          <ul className="mt-2 grid gap-2.5">
            {acts.map((a) => {
              const L = labelActivity(a, index, trails);
              const km = a.distanceKm ?? (kmOf(a.segmentIds) || null);
              const pts = pointsByAct.get(a.id) ?? 0;
              return (
                <li key={a.id}>
                  <Link href={`/journal/${a.id}`} className="flex items-center gap-3.5 rounded-[20px] bg-white p-2.5 pe-3.5 shadow-[inset_0_0_0_1px_rgba(41,62,67,.06)] hover:bg-sand/60 transition-colors">
                    {a.photoIds[0] ? (
                      <PhotoThumb id={a.photoIds[0]} className="h-[72px] w-[72px] shrink-0 rounded-[15px] object-cover" />
                    ) : L.trail ? (
                      <TrailArt t={L.trail} className="h-[72px] w-[72px] shrink-0" rounded="rounded-[15px]" sizes="72px" />
                    ) : (
                      <span className="h-[72px] w-[72px] shrink-0 rounded-[15px] bg-sand" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-display text-[1.08rem] leading-tight text-slate">{L.title}</div>
                      {L.sub && <div className="truncate text-[13.5px] font-bold text-red-ink">{L.sub}</div>}
                      <div className="mt-0.5 truncate text-[13px] text-mute">
                        {[km != null ? `${formatKm(km)} ק״מ` : null, a.durationMin ? formatDuration(a.durationMin) : null, heDate(a.date)].filter(Boolean).join(" · ")}
                      </div>
                    </div>
                    <div className="shrink-0 text-center">
                      {pts > 0 ? (
                        <span className="flex items-center gap-1">
                          <span className="num signed text-[14px] text-slate">+{pts}</span>
                          <Backpack size={22} />
                        </span>
                      ) : (
                        <span className="text-[12px] font-bold text-faint">חוזר</span>
                      )}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
