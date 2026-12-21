"use client";
import Link from "next/link";
import { useState } from "react";
import type { Progress } from "@/lib/data";
import { trailKm } from "@/lib/filters";
import { formatKm } from "@/lib/geo";
import { DIFFICULTY_LABEL, potentialPoints, scoreFor, segmentDifficulty, segmentKm } from "@/lib/rewards";
import type { Trail } from "@/lib/types";
import { regionText, TrailArt } from "./bits";
import { Backpack } from "./brand";
import CompletionSheet from "./CompletionSheet";

/** Selected route preview: real photo (or the route's own outline), name, distance, difficulty, reward. */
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
  const [recording, setRecording] = useState(false);

  return (
    <div className="px-4 pb-5">
      <div className="flex gap-3.5">
        <TrailArt t={trail} className="h-[92px] w-[92px] shrink-0" rounded="rounded-[18px]" sizes="92px" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-[1.35rem] leading-tight text-slate line-clamp-2">{trail.nameHe}</h2>
            <button onClick={onClose} className="-mt-1 -me-1 shrink-0 rounded-full min-h-[40px] min-w-[40px] text-[13px] font-bold text-mute" aria-label="סגירת התצוגה">
              סגירה
            </button>
          </div>
          {seg && !single ? (
            <p className="mt-0.5 truncate text-[14px] font-bold text-red-ink">
              מקטע {seg.n} · {seg.nameHe}
            </p>
          ) : (
            <p className="mt-0.5 truncate text-[14px] text-mute">{regionText(trail)}</p>
          )}
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[14px] text-ink">
            {km != null && (
              <span>
                {estimate && "~"}
                <span className="num">{formatKm(km, km < 20 ? 1 : 0)}</span> ק״מ
              </span>
            )}
            {diff && <span className="text-mute">· {DIFFICULTY_LABEL[diff]}</span>}
            {loadingLine && <span className="text-mute">· טוען קו…</span>}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-3 rounded-2xl bg-sand px-4 py-2.5">
        {done ? (
          <span className="flex-1 text-[14px] font-bold text-olive-ink">הושלם ✓</span>
        ) : (
          <>
            <span className="flex-1 text-[14px] font-bold text-slate">{seg ? "תקבלו" : `${b.done}/${b.total} מקטעים · נותרו`}</span>
            {reward > 0 && <span className="num signed text-[1.3rem] leading-none text-slate">+{reward.toLocaleString("he-IL")}</span>}
          </>
        )}
        <Backpack size={26} muted={done} />
      </div>

      <div className="mt-3 flex gap-2.5">
        {seg && (
          <button className={`btn flex-1 min-h-[50px] ${done ? "btn-quiet bg-white" : "btn-accent"}`} onClick={() => setRecording(true)}>
            {done ? "רישום טיול חוזר" : "סימון שעשיתי"}
          </button>
        )}
        <Link className={`btn min-h-[50px] ${seg ? "btn-quiet bg-white" : "btn-accent flex-1"}`} href={`/trails/${trail.id}`}>
          {seg ? "פרטים" : "לעמוד השביל"}
        </Link>
      </div>

      {!single && !seg && (
        <ul className="mt-4 rounded-2xl bg-white divide-y divide-rule/70">
          {trail.segments.map((s) => {
            const sd = progress.completedSegments.has(s.id);
            return (
              <li key={s.id}>
                <button onClick={() => onSelectSegment(s.id)} className="w-full flex items-center gap-3 px-3.5 min-h-[48px] text-start">
                  <span className={`num grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] ${sd ? "bg-olive text-white" : "bg-sand text-slate"}`}>{s.n}</span>
                  <span className="min-w-0 flex-1 truncate text-[15px] text-ink">{s.nameHe}</span>
                  {sd && <span className="text-[12px] font-bold text-olive-ink">הושלם</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {seg && !single && (
        <button className="mt-2 min-h-[44px] text-[14px] font-bold text-slate/70" onClick={() => onSelectSegment(null)}>
          כל המקטעים של {trail.nameHe}
        </button>
      )}
      {recording && seg && <CompletionSheet trail={trail} trails={trails} segmentIds={[seg.id]} completed={progress.completedSegments} onClose={() => setRecording(false)} />}
    </div>
  );
}
