"use client";
import Link from "next/link";
import { useState } from "react";
import type { Progress } from "@/lib/data";
import { trailKm } from "@/lib/filters";
import { formatKm } from "@/lib/geo";
import { DIFFICULTY_LABEL, potentialPoints, scoreFor, segmentDifficulty, segmentKm } from "@/lib/rewards";
import { durationText, gainFact, hoursText } from "@/lib/trailFacts";
import type { Trail } from "@/lib/types";
import { Blaze, regionText, TrailArt } from "./bits";
import { Backpack } from "./brand";
import CompletionSheet from "./CompletionSheet";

/** Selected route on the map: a photo card with the numbers that matter and one clear action. */
export default function SelectionPanel({
  trail,
  trails,
  segmentId,
  progress,
  loadingLine,
  onSelectSegment,
  onClose,
}: {
  trail: Trail;
  trails: Trail[];
  segmentId: string | null;
  progress: Progress;
  loadingLine?: boolean;
  onSelectSegment: (id: string | null) => void;
  onClose: () => void;
}) {
  const single = trail.segments.length === 1;
  const seg = segmentId ? trail.segments.find((s) => s.id === segmentId) ?? null : single ? trail.segments[0] : null;
  const b = progress.byTrail.get(trail.id) ?? { done: 0, total: trail.segments.length };
  const done = seg ? progress.completedSegments.has(seg.id) : b.total > 0 && b.done === b.total;
  const reward = seg ? (done ? 0 : scoreFor(seg, trail).total) : potentialPoints(trail, progress.completedSegments);
  const estimate = seg?.kmQuality === "estimate";
  const km = seg && !single ? segmentKm(seg, trail) : trailKm(trail);
  const diff = seg ? segmentDifficulty(seg, trail) : trail.official.difficulty ?? null;
  const gain = single ? gainFact(trail)?.m ?? null : null;
  const hours = seg ? scoreFor(seg, trail).hours : trail.segments.reduce((a, s) => a + scoreFor(s, trail).hours, 0);
  const photoTrail = seg && !single && seg.photo ? { ...trail, photo: seg.photo } : trail;
  const [recording, setRecording] = useState(false);

  return (
    <div className="px-3 pb-5">
      <div className="relative">
        <TrailArt t={photoTrail} className="aspect-[16/9] w-full" rounded="rounded-[22px]" sizes="(min-width:1024px) 400px, 100vw" credit blaze={false} />
        <div className={`pointer-events-none absolute inset-0 rounded-[22px] ${photoTrail.photo ? "photo-fade" : "bg-gradient-to-t from-black/45 to-transparent to-50%"}`} />
        <button onClick={onClose} className="glass absolute top-2.5 left-2.5 grid h-10 w-10 place-items-center rounded-full text-slate" aria-label="סגירת התצוגה">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        {done && <span className="absolute top-3 right-3 rounded-full bg-water px-3 py-1 text-[12px] font-semibold text-white shadow">הושלם ✓</span>}
        <div className="absolute inset-x-4 bottom-3 text-white">
          {seg && !single && (
            <p className="text-[13px] font-semibold text-white/85">
              מקטע {seg.n} · {seg.nameHe}
            </p>
          )}
          <h2 className="text-[1.45rem] leading-tight drop-shadow line-clamp-2">{trail.nameHe}</h2>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2 px-1 text-[13.5px] text-mute">
        <Blaze t={trail} className="h-3.5 w-5" />
        <span className="truncate">{regionText(trail)}</span>
        {diff && <span className="ms-auto shrink-0 rounded-full bg-sand px-2.5 py-0.5 text-[12.5px] font-semibold text-slate">{DIFFICULTY_LABEL[diff]}</span>}
      </div>

      <dl className="mt-3 grid grid-cols-3 rounded-[18px] bg-white/70 py-3 text-center shadow-[inset_0_0_0_1px_rgba(255,255,255,.8)]">
        <Fact label="אורך" value={km != null ? `${estimate ? "~" : ""}${formatKm(km, km < 20 ? 1 : 0)}` : "—"} unit="ק״מ" />
        <Fact label="עלייה" value={gain != null ? gain.toLocaleString("he-IL") : "—"} unit={gain != null ? "מ׳" : ""} />
        <Fact label="זמן משוער" value={(seg && !single ? hoursText(hours) : durationText(trail)?.replace(/^כ־/, "").replace(" ימי הליכה", " ימים")) ?? hoursText(hours) ?? "—"} />
      </dl>
      {loadingLine && <p className="mt-2 px-1 text-[12px] text-mute">טוען את קו המסלול…</p>}

      <div className="mt-3 flex items-center gap-3 rounded-[18px] tile-sky px-4 py-2.5">
        <Backpack size={30} muted={done} />
        <span className="flex-1 text-[14px] font-semibold text-slate">
          {done ? "המוצ׳ילות כבר אצלכם" : seg ? "על המסלול הזה תקבלו" : `${b.done}/${b.total} מקטעים · עוד`}
        </span>
        {reward > 0 && <span className="num signed text-[1.35rem] leading-none text-slate">+{reward.toLocaleString("he-IL")}</span>}
      </div>

      <div className="mt-3 flex gap-2.5">
        {seg && (
          <button className={`btn flex-1 min-h-[52px] ${done ? "btn-quiet bg-white" : "btn-primary"}`} onClick={() => setRecording(true)}>
            {done ? "רישום טיול חוזר" : "סימון שעשיתי"}
          </button>
        )}
        <Link className={`btn min-h-[52px] ${seg ? "btn-quiet bg-white/80" : "btn-primary flex-1"}`} href={`/trails/${trail.id}`}>
          {seg ? "פרטים" : "לעמוד השביל"}
        </Link>
      </div>

      {!single && !seg && (
        <ul className="mt-4 rounded-[18px] bg-white/75 divide-y divide-rule/70">
          {trail.segments.map((s) => {
            const sd = progress.completedSegments.has(s.id);
            return (
              <li key={s.id}>
                <button onClick={() => onSelectSegment(s.id)} className="w-full flex items-center gap-3 px-3.5 min-h-[50px] text-start">
                  <span className={`num grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] ${sd ? "bg-water text-white" : "bg-sand text-slate"}`}>{s.n}</span>
                  <span className="min-w-0 flex-1 truncate text-[15px] text-ink">{s.nameHe}</span>
                  {sd && <span className="text-[12px] font-semibold text-olive-ink">הושלם</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {seg && !single && (
        <button className="mt-2 min-h-[44px] px-1 text-[14px] font-semibold text-slate/70" onClick={() => onSelectSegment(null)}>
          כל המקטעים של {trail.nameHe}
        </button>
      )}
      {recording && seg && <CompletionSheet trail={trail} trails={trails} segmentIds={[seg.id]} completed={progress.completedSegments} onClose={() => setRecording(false)} />}
    </div>
  );
}

function Fact({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="min-w-0 border-s border-rule/80 first:border-0 px-1">
      <dt className="text-[11.5px] font-medium text-mute">{label}</dt>
      <dd className="mt-0.5 truncate">
        <span className="num text-[1.15rem] text-slate">{value}</span>
        {unit && <span className="text-[12px] text-mute"> {unit}</span>}
      </dd>
    </div>
  );
}
