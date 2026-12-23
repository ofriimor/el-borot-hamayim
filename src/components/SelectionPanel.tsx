"use client";
import Link from "next/link";
import { useState } from "react";
import type { Progress } from "@/lib/data";
import { trailKm } from "@/lib/filters";
import { formatKm } from "@/lib/geo";
import { potentialPoints, scoreFor, segmentKm } from "@/lib/rewards";
import { heightsOf, segmentGrade, trailGrade } from "@/lib/difficulty";
import { DifficultyTag } from "./Difficulty";
import { durationText, gainFact, hoursText, splitFact, trailMinutes } from "@/lib/trailFacts";
import { segmentTrail } from "@/lib/segmentTrail";
import type { Trail } from "@/lib/types";
import { usePhotoTone } from "@/lib/photoTone";
import { Blaze, regionText, TrailArt } from "./bits";
import TrailDetails from "./TrailDetails";
import { HeartButton } from "./Heart";
import { Backpack } from "./brand";
import CompletionSheet from "./CompletionSheet";
import { PhotoCredit } from "@/components/Credit";

/** Selected route on the map: the photo melts into the sheet, the numbers that matter, one action —
 *  and the full details right below, revealed by pulling the sheet up (no "details" button). */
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
  const diff = seg ? segmentGrade(seg, trail) : trailGrade(trail);
  const gain = (seg && !single ? heightsOf(trail, seg)?.gain : gainFact(trail)?.m) ?? null;
  const hours = single ? (trailMinutes(trail) ?? 0) / 60 : seg ? scoreFor(seg, trail).hours : trail.segments.reduce((a, s) => a + scoreFor(s, trail).hours, 0);
  const photoTrail = seg && !single && seg.photo ? { ...trail, photo: seg.photo } : trail;
  const view = seg && !single ? segmentTrail(trail, seg) : trail;
  const [recording, setRecording] = useState(false);

  const tone = usePhotoTone(photoTrail.photo?.small ?? photoTrail.photo?.url);

  return (
    <div className="pb-6 sheet-in">
      {/* The photo runs behind the title, numbers and actions, dissolving into its own tone and then into the sheet. */}
      <div className="relative -mt-5 overflow-hidden" style={{ background: tone, transition: "background-color .6s ease" }}>
        <TrailArt t={photoTrail} className="zoom-settle absolute inset-x-0 top-0 h-[min(78vw,400px)] w-full" eager blaze={false} tone={photoTrail.photo ? undefined : { bg: "#253C40", fg: "#C6E3F1" }} />
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[min(78vw,400px)]"
          style={{
            background: `linear-gradient(to bottom, rgba(0,0,0,.16) 0%, transparent 18%, transparent 34%, color-mix(in srgb, ${tone} 22%, transparent) 50%, color-mix(in srgb, ${tone} 62%, transparent) 70%, color-mix(in srgb, ${tone} 90%, transparent) 88%, ${tone} 100%)`,
          }}
        />
        <button onClick={onClose} className="glass-dark absolute top-3 left-3 z-[1] grid h-9 w-9 place-items-center rounded-full" aria-label="סגירת התצוגה">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <PhotoCredit photos={[photoTrail.photo]} className="absolute left-4 top-[58px] z-[2]" />
        {done && <span className="absolute top-3 right-3 z-[1] rounded-full bg-cream px-3 py-1 text-[12px] font-bold text-olive-ink shadow">הושלם</span>}

        <div className="settle relative px-4 pt-[min(48vw,250px)] pb-5 text-white">
          {seg && !single && (
            <p className="text-[13px] font-semibold text-white/80">
              {trail.nameHe} · מקטע {seg.n}
            </p>
          )}
          <h2 className="text-[1.75rem] leading-tight drop-shadow-[0_2px_12px_rgba(0,0,0,.35)] line-clamp-2">{view.nameHe}</h2>
          <div className="mt-1 flex items-center gap-2 text-[13px] text-white/85">
            <Blaze t={trail} className="h-3 w-[18px]" />
            <span className="truncate">{regionText(view)}</span>
            {diff && <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-0.5 text-[12px] font-semibold text-white backdrop-blur"><DifficultyTag grade={diff} light /></span>}
          </div>

          <dl className="mt-4 grid grid-cols-3 rounded-[20px] bg-white/12 py-3 text-center backdrop-blur-md shadow-[inset_0_0_0_1px_rgba(255,255,255,.18)]">
            <Fact label="אורך" value={km != null ? `${estimate ? "~" : ""}${formatKm(km, km < 20 ? 1 : 0)}` : "—"} unit="ק״מ" />
            <Fact label="עלייה" value={gain != null ? gain.toLocaleString("he-IL") : "—"} unit={gain != null ? "מ׳" : ""} />
            <Fact label="זמן משוער" value={durationText(view) ?? hoursText(hours) ?? "—"} />
          </dl>
          {loadingLine && <p className="mt-2 px-1 text-[12px] text-white/70">טוען את קו המסלול…</p>}

          <div className="mt-2.5 flex items-center gap-3 rounded-[20px] bg-white/12 px-4 py-2.5 backdrop-blur-md shadow-[inset_0_0_0_1px_rgba(255,255,255,.18)]">
            <Backpack size={30} muted={done} />
            <span className="flex-1 text-[14px] font-semibold text-white/85">
              {done ? "המוצ׳ילות כבר אצלכם" : seg ? "על המסלול הזה תקבלו" : `${b.done}/${b.total} מקטעים · עוד`}
            </span>
            {reward > 0 && <span className="num signed text-[1.35rem] leading-none text-white">+{reward.toLocaleString("he-IL")}</span>}
          </div>

          <div className="mt-3 flex gap-2.5">
            {seg && (
              <button className={`btn flex-1 min-h-[52px] ${done ? "bg-white/90 text-slate" : "btn-primary"}`} onClick={() => setRecording(true)}>
                {done ? "רישום טיול חוזר" : "סימון שעשיתי"}
              </button>
            )}
            {!seg && (
              <Link href={`/trails/${trail.id}`} className="btn btn-primary min-h-[52px] flex-1">
                לכל {trail.segments.length} המקטעים
              </Link>
            )}
            <HeartButton trailId={trail.id} />
          </div>
        </div>
      </div>
      {/* tone → sheet */}
      <div aria-hidden="true" className="h-10" style={{ background: `linear-gradient(to bottom, ${tone}, transparent)` }} />

      <div className="px-3 -mt-4">
      {!single && !seg && (
        <ul className="mt-4 rounded-[20px] bg-white divide-y divide-rule/70">
          {trail.segments.map((s) => {
            const sd = progress.completedSegments.has(s.id);
            return (
              <li key={s.id}>
                <button onClick={() => onSelectSegment(s.id)} className="w-full flex items-center gap-3 px-3.5 min-h-[50px] text-start">
                  <span className={`num grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] ${sd ? "bg-olive text-white" : "bg-cream text-slate"}`}>{s.n}</span>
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
      <TrailDetails trail={view} trails={trails} />
      <Link href={`/trails/${view.id}`} className="btn btn-dark mt-7 flex min-h-[52px] w-full text-[15px]">
        {seg && !single ? "לעמוד המקטע" : single ? "לעמוד המסלול" : "לעמוד השביל"}
      </Link>
      </div>
      {recording && seg && <CompletionSheet trail={trail} trails={trails} segmentIds={[seg.id]} completed={progress.completedSegments} onClose={() => setRecording(false)} />}
    </div>
  );
}

function Fact({ label, value, unit }: { label: string; value: string; unit?: string }) {
  const p = unit ? { num: value, unit } : splitFact(value);
  return (
    <div className="min-w-0 border-s border-white/20 first:border-0 px-1">
      <dt className="text-[11.5px] font-medium text-white/70">{label}</dt>
      <dd className="mt-0.5 truncate">
        <span className="num signed text-[1.15rem] text-white">{p.num}</span>
        {p.unit && <span className="text-[12px] text-white/70"> {p.unit}</span>}
      </dd>
    </div>
  );
}
