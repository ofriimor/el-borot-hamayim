"use client";
import Link from "next/link";
import { useState } from "react";
import type { Progress } from "@/lib/data";
import { trailKm } from "@/lib/filters";
import { formatKm } from "@/lib/geo";
import { DIFFICULTY_LABEL, potentialPoints, scoreFor, segmentDifficulty, segmentKm } from "@/lib/rewards";
import { durationText, gainFact, hoursText, splitFact } from "@/lib/trailFacts";
import type { Trail } from "@/lib/types";
import { usePhotoTone } from "@/lib/photoTone";
import { Blaze, regionText, TrailArt } from "./bits";
import TrailDetails, { trailLoop } from "./TrailDetails";
import { Backpack } from "./brand";
import CompletionSheet from "./CompletionSheet";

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
  const diff = seg ? segmentDifficulty(seg, trail) : trail.official.difficulty ?? null;
  const gain = single ? gainFact(trail)?.m ?? null : null;
  const hours = seg ? scoreFor(seg, trail).hours : trail.segments.reduce((a, s) => a + scoreFor(s, trail).hours, 0);
  const photoTrail = seg && !single && seg.photo ? { ...trail, photo: seg.photo } : trail;
  const [recording, setRecording] = useState(false);

  const tone = usePhotoTone(photoTrail.photo?.small ?? photoTrail.photo?.url);
  const start = trail.start ?? null;

  return (
    <div className="pb-6">
      {/* Photo, edge to edge, melting into the sheet in its own tone */}
      <div className="relative -mt-5" style={{ background: tone }}>
        <TrailArt t={photoTrail} className="aspect-[16/10] w-full" sizes="(min-width:1024px) 430px, 100vw" blaze={false} />
        <div className="pointer-events-none absolute inset-0" style={{ background: `linear-gradient(to bottom, rgba(0,0,0,.18) 0%, transparent 28%, color-mix(in srgb, ${tone} 50%, transparent) 62%, ${tone} 100%)` }} />
        <button onClick={onClose} className="glass-dark absolute top-3 left-3 grid h-9 w-9 place-items-center rounded-full" aria-label="סגירת התצוגה">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        {done && <span className="absolute top-3 right-3 rounded-full bg-olive px-3 py-1 text-[12px] font-semibold text-white shadow">הושלם</span>}
        <div className="absolute inset-x-5 bottom-3 text-white">
          {seg && !single && (
            <p className="text-[13px] font-semibold text-white/80">
              מקטע {seg.n} · {seg.nameHe}
            </p>
          )}
          <h2 className="text-[1.6rem] leading-tight drop-shadow-[0_2px_10px_rgba(0,0,0,.3)] line-clamp-2">{trail.nameHe}</h2>
          <div className="mt-1 flex items-center gap-2 text-[13px] text-white/80">
            <Blaze t={trail} className="h-3 w-[18px]" />
            <span className="truncate">{regionText(trail)}</span>
            {diff && <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-0.5 text-[12px] font-semibold text-white backdrop-blur">{DIFFICULTY_LABEL[diff]}</span>}
          </div>
        </div>
      </div>
      <div aria-hidden="true" className="h-6" style={{ background: `linear-gradient(to bottom, ${tone}, transparent)` }} />

      <div className="px-3 -mt-3">
      <dl className="grid grid-cols-3 rounded-[20px] bg-white py-3 text-center shadow-[0_8px_24px_-14px_rgba(37,60,64,.4)]">
        <Fact label="אורך" value={km != null ? `${estimate ? "~" : ""}${formatKm(km, km < 20 ? 1 : 0)}` : "—"} unit="ק״מ" />
        <Fact label="עלייה" value={gain != null ? gain.toLocaleString("he-IL") : "—"} unit={gain != null ? "מ׳" : ""} />
        <Fact label="זמן משוער" value={(seg && !single ? hoursText(hours) : durationText(trail)?.replace(/^כ־/, "").replace(" ימי הליכה", " ימים")) ?? hoursText(hours) ?? "—"} />
      </dl>
      {loadingLine && <p className="mt-2 px-1 text-[12px] text-mute">טוען את קו המסלול…</p>}

      <div className="mt-3 flex items-center gap-3 rounded-[20px] tile-deep px-4 py-2.5">
        <Backpack size={30} muted={done} />
        <span className="flex-1 text-[14px] font-semibold text-cream/85">
          {done ? "המוצ׳ילות כבר אצלכם" : seg ? "על המסלול הזה תקבלו" : `${b.done}/${b.total} מקטעים · עוד`}
        </span>
        {reward > 0 && <span className="num signed text-[1.35rem] leading-none text-cream">+{reward.toLocaleString("he-IL")}</span>}
      </div>

      <div className="mt-3 flex gap-2.5">
        {seg && (
          <button className={`btn flex-1 min-h-[52px] ${done ? "btn-quiet bg-white" : "btn-primary"}`} onClick={() => setRecording(true)}>
            {done ? "רישום טיול חוזר" : "סימון שעשיתי"}
          </button>
        )}
        {start && (
          <a className={`btn min-h-[52px] ${seg ? "btn-dark px-6" : "btn-primary flex-1"}`} href={`https://waze.com/ul?ll=${start[1].toFixed(5)},${start[0].toFixed(5)}&navigate=yes`} target="_blank" rel="noopener noreferrer">
            ניווט
          </a>
        )}
      </div>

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
      <TrailDetails trail={trail} loop={trailLoop(trail)} />
      <Link href={`/trails/${trail.id}`} className="mt-7 flex min-h-[48px] items-center justify-center rounded-full bg-cream text-[14px] font-semibold text-slate">
        מפה מלאה ומקטעים
      </Link>
      </div>
      {recording && seg && <CompletionSheet trail={trail} trails={trails} segmentIds={[seg.id]} completed={progress.completedSegments} onClose={() => setRecording(false)} />}
    </div>
  );
}

function Fact({ label, value, unit }: { label: string; value: string; unit?: string }) {
  const p = unit ? { num: value, unit } : splitFact(value);
  return (
    <div className="min-w-0 border-s border-rule/80 first:border-0 px-1">
      <dt className="text-[11.5px] font-medium text-mute">{label}</dt>
      <dd className="mt-0.5 truncate">
        <span className="num signed text-[1.15rem] text-slate">{p.num}</span>
        {p.unit && <span className="text-[12px] text-mute"> {p.unit}</span>}
      </dd>
    </div>
  );
}
