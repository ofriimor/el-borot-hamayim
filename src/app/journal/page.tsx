"use client";
import Picture from "@/components/Picture";
import type { Photo } from "@/lib/types";
import Link from "next/link";
import { useMemo } from "react";
import { Backpack } from "@/components/brand";
import HikeCard from "@/components/HikeCard";
import { buildIndex, useProgress, useTrailData } from "@/lib/data";
import { formatKm } from "@/lib/geo";
import { labelActivity } from "@/lib/journal";
import { segmentKm, sortActivities } from "@/lib/rewards";
import { useAppState } from "@/lib/store";
import type { Activity } from "@/lib/types";
import { PhotoCredit } from "@/components/Credit";

const MONTHS = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"];

export default function JournalPage() {
  const { data } = useTrailData();
  const { activities } = useAppState();
  const trails = useMemo(() => data?.trails ?? [], [data]);
  const progress = useProgress(trails, activities);
  const index = useMemo(() => buildIndex(trails), [trails]);
  const pointsByAct = useMemo(() => {
    const m = new Map<string, number>();
    for (const tx of progress.ledger) m.set(tx.activityId, (m.get(tx.activityId) ?? 0) + tx.points);
    return m;
  }, [progress.ledger]);
  const hikes = useMemo(
    () =>
      sortActivities(activities)
        .reverse()
        .map((a) => {
          const seg = a.segmentIds.reduce((x, id) => {
            const e = index.get(id);
            return x + (e ? segmentKm(e.seg, e.trail) ?? 0 : 0);
          }, 0);
          return { a, km: a.distanceKm ?? (seg || null) };
        }),
    [activities, index],
  );
  const months = useMemo(() => {
    const m = new Map<string, typeof hikes>();
    for (const h of hikes) m.set(h.a.date.slice(0, 7), [...(m.get(h.a.date.slice(0, 7)) ?? []), h]);
    return [...m.entries()];
  }, [hikes]);

  if (!activities.length) return <Empty photos={[...(data?.covers ?? []), ...trails.flatMap((t) => (t.kind !== "local" && t.photo ? [t.photo] : []))].slice(0, 3)} />;

  const totalKm = hikes.reduce((x, h) => x + (h.km ?? 0), 0);
  return (
    <div className="mx-auto max-w-3xl px-[var(--page-x)] lg:max-w-6xl lg:px-8">
      <header className="flex items-center justify-between gap-3 pt-[calc(var(--safe-top)+1.25rem)] lg:pt-8">
        <h1 className="text-[2.4rem] leading-none text-slate">היומן</h1>
        <Link href="/journal/new" className="btn btn-primary min-h-[48px] ps-4 pe-5">
          <Plus />
          רישום טיול
        </Link>
      </header>

      <div className="lg:grid lg:grid-cols-[21rem_minmax(0,1fr)] lg:items-start lg:gap-x-8">
      <section aria-label="סיכום" className="mt-5 grid lg:sticky lg:top-24 grid-cols-[1.35fr_1fr] grid-rows-2 gap-3">
        <div className="row-span-2 flex min-h-[204px] flex-col justify-between overflow-hidden rounded-[30px] tile-deep p-5">
          <div>
            <div className="num text-[3.3rem] leading-none text-cream">{formatKm(totalKm, 0)}</div>
            <div className="mt-1.5 text-[15px] text-cream/80">ק״מ ברגליים</div>
          </div>
          <KmBars hikes={hikes} />
        </div>
        <div className="flex flex-col justify-between rounded-[26px] bg-olive p-4 text-white">
          <div className="num text-[2rem] leading-none">{hikes.length.toLocaleString("he-IL")}</div>
          <div className="text-[14px] font-semibold text-white">{hikes.length === 1 ? "טיול" : "טיולים"}</div>
        </div>
        <Link href="/profile" className="relative flex flex-col justify-between overflow-hidden rounded-[26px] bg-red p-4 text-white">
          <Backpack size={64} className="absolute -bottom-2 -left-2 rotate-[-10deg]" />
          <div className="num text-[2rem] leading-none">{progress.totalPoints.toLocaleString("he-IL")}</div>
          <div className="text-[14px] font-semibold text-white">מוצ׳ילות</div>
        </Link>
      </section>

      <div>
      {months.map(([m, list], mi) => (
        <section key={m} className="mt-8 lg:first:mt-4" aria-labelledby={`m-${m}`}>
          <div className="flex items-baseline justify-between">
            <h2 id={`m-${m}`} className="text-[1.5rem] text-slate">
              {MONTHS[Number(m.slice(5)) - 1]} <span className="num font-normal text-mute">{m.slice(0, 4)}</span>
            </h2>
            {list.some((h) => h.km) && (
              <span className="text-[14px] text-mute">
                <span className="num">{formatKm(list.reduce((x, h) => x + (h.km ?? 0), 0), 0)}</span> ק״מ
              </span>
            )}
          </div>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {list.map(({ a, km }, i) => (
              <li key={a.id} className={mi === 0 && i === 0 ? "sm:col-span-2" : "only:sm:col-span-2 sm:[&:only-child>a>div]:aspect-[5/2]"}>
                <HikeCard a={a} km={km} label={labelActivity(a, index, trails)} points={pointsByAct.get(a.id) ?? 0} big={mi === 0 && i === 0} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      </div>
      </div>
    </div>
  );
}

const Plus = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

/** Km in each of the last six months; this month is on the left, where the eye ends in Hebrew. */
function KmBars({ hikes }: { hikes: { a: Activity; km: number | null }[] }) {
  const now = new Date();
  const bars = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return { key, name: MONTHS[d.getMonth()], km: hikes.reduce((x, h) => x + (h.a.date.startsWith(key) ? h.km ?? 0 : 0), 0) };
  });
  const max = Math.max(...bars.map((b) => b.km));
  if (!max) return <p className="text-[13px] text-cream/70">הטיול הבא יפתח את הגרף של החודשים האחרונים.</p>;
  return (
    <ul className="flex h-[78px] items-end gap-2" aria-label="ק״מ בששת החודשים האחרונים">
      {bars.map((b) => (
        <li key={b.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${b.name}: ${formatKm(b.km, 0)} ק״מ`}>
          <span className="sr-only">{`${b.name}: ${formatKm(b.km, 0)} ק״מ`}</span>
          <span aria-hidden="true" className="w-full rounded-[6px]" style={{ height: b.km ? `${Math.max(12, (b.km / max) * 100)}%` : 5, background: b.km ? "#C6E3F1" : "rgba(198,227,241,.25)" }} />
          <span aria-hidden="true" className="num text-[11px] leading-none text-cream/70">
            {Number(b.key.slice(5))}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Before the first hike: somewhere to go, and two clearly different next steps. */
function Empty({ photos }: { photos: Photo[] }) {
  return (
    <div className="mx-auto max-w-3xl px-[var(--page-x)] lg:px-8">
      <h1 className="pt-[calc(var(--safe-top)+1.25rem)] text-[2.4rem] leading-none text-slate lg:pt-8">היומן</h1>
      <section className="relative mt-5 overflow-hidden rounded-[34px] tile-deep px-6 pb-6 pt-9">
        <div className="relative mx-auto h-[210px] max-w-[320px]" aria-hidden="true">
          {[
            { r: -8, x: "54%", y: 26 },
            { r: 8, x: "0%", y: 24 },
            { r: -2, x: "27%", y: 0 },
          ].map((p, i) => (
            <span key={i} className="absolute block h-[172px] w-[46%] overflow-hidden rounded-[20px] border-[5px] border-cream bg-olive shadow-[0_18px_30px_-14px_rgba(0,0,0,.6)]" style={{ insetInlineStart: p.x, top: p.y, transform: `rotate(${p.r}deg)` }}>
              {photos[i] && <Picture photo={photos[i]} alt="" eager />}
            </span>
          ))}
        </div>
        <PhotoCredit photos={photos.slice(0, 3)} className="absolute left-4 top-4 z-[2]" />
        <h2 className="mt-6 text-[1.9rem] leading-tight text-cream">השביל הזה מתחיל כאן</h2>
        <p className="mt-2 text-[16px] leading-relaxed text-cream/85">עלה עליו עכשיו.</p>
        <div className="mt-5 grid gap-2.5">
          <Link href="/journal/new" className="btn btn-primary min-h-[54px] text-[1.05rem]">
            <Plus />
            רישום טיול
          </Link>
          <Link href="/trails" className="btn min-h-[54px] bg-sky text-[1.05rem] text-slate">
            בחירת מסלול
          </Link>
        </div>
      </section>
    </div>
  );
}
