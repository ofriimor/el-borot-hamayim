"use client";
import { useState } from "react";
import { deletePhoto, savePhoto } from "@/lib/photos";
import { saveErrorText } from "@/lib/saveError";
import { today, validDate } from "@/lib/store";
import type { Activity, Trail } from "@/lib/types";
import { Star } from "./bits";
import PhotoThumb from "./PhotoThumb";
import SegmentPicker from "./SegmentPicker";

export type ActivityDraft = Omit<Activity, "id" | "createdAt" | "updatedAt">;

export function emptyDraft(): ActivityDraft {
  return { date: today(), title: null, segmentIds: [], durationMin: null, distanceKm: null, notes: "", rating: null, companions: "", photoIds: [], source: "manual", track: null };
}

export default function ActivityForm({
  trails,
  completed,
  initial,
  initialTrailId,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  trails: Trail[];
  completed: Set<string>;
  initial: ActivityDraft;
  initialTrailId?: string | null;
  submitLabel: string;
  onSubmit: (d: ActivityDraft) => void;
  onCancel: () => void;
}) {
  const [d, setD] = useState<ActivityDraft>(initial);
  const [hours, setHours] = useState(initial.durationMin != null ? String(Math.floor(initial.durationMin / 60)) : "");
  const [mins, setMins] = useState(initial.durationMin != null ? String(Math.round(initial.durationMin % 60)) : "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof ActivityDraft>(k: K, v: ActivityDraft[K]) => setD((x) => ({ ...x, [k]: v }));

  async function onPhotos(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setErr(null);
    try {
      const ids: string[] = [];
      for (const f of Array.from(files).slice(0, 12)) ids.push(await savePhoto(f));
      set("photoIds", [...d.photoIds, ...ids]);
    } catch (e) {
      setErr((e as Error).message || "העלאת התמונה נכשלה");
    } finally {
      setBusy(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!validDate(d.date)) return setErr("יש לבחור תאריך");
    if (d.date > today()) return setErr("תאריך הטיול לא יכול להיות בעתיד");
    if (!d.segmentIds.length) return setErr("בחרו לפחות שביל אחד");
    const h = hours ? parseInt(hours, 10) : 0,
      m = mins ? parseInt(mins, 10) : 0;
    if ((hours && (isNaN(h) || h < 0 || h > 720)) || (mins && (isNaN(m) || m < 0 || m > 59))) return setErr("משך הטיול אינו תקין");
    const durationMin = hours || mins ? h * 60 + m : null;
    if (d.distanceKm != null && (isNaN(d.distanceKm) || d.distanceKm < 0 || d.distanceKm > 3000)) return setErr("המרחק אינו תקין");
    try {
      onSubmit({ ...d, durationMin, notes: d.notes.slice(0, 5000), companions: d.companions.slice(0, 300), title: d.title?.trim() ? d.title.trim().slice(0, 120) : null });
    } catch (x) {
      setErr(saveErrorText(x));
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 lg:grid-cols-2 lg:items-start" noValidate>
      <div className="rounded-[28px] tile-deep p-5">
        <span className="mb-3 block font-display text-[1.3rem] font-extrabold text-cream">איפה הייתם?</span>
        <SegmentPicker trails={trails} value={d.segmentIds} onChange={(v) => set("segmentIds", v)} initialTrailId={initialTrailId} completed={completed} />
      </div>

      <div className="grid gap-3">
      <div className="grid gap-5 rounded-[28px] bg-cream p-5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="f-date">
            תאריך
          </label>
          <input id="f-date" type="date" className="field !bg-white" value={d.date} max={today()} onChange={(e) => set("date", e.target.value)} required />
        </div>
        <div>
          <label className="label" htmlFor="f-title">
            כותרת, לא חובה
          </label>
          <input id="f-title" className="field !bg-white" value={d.title ?? ""} maxLength={120} onChange={(e) => set("title", e.target.value)} placeholder="למשל: בוקר ערפילי בגולן" />
        </div>
        <div>
          <span className="label">משך בפועל</span>
          <div className="flex gap-2">
            <input aria-label="שעות" inputMode="numeric" className="field !bg-white" placeholder="שעות" value={hours} onChange={(e) => setHours(e.target.value.replace(/\D/g, ""))} />
            <input aria-label="דקות" inputMode="numeric" className="field !bg-white" placeholder="דקות" value={mins} onChange={(e) => setMins(e.target.value.replace(/\D/g, ""))} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="f-dist">
            מרחק בק״מ, אם ידוע
          </label>
          <input
            id="f-dist"
            inputMode="decimal"
            className="field !bg-white"
            value={d.distanceKm ?? ""}
            onChange={(e) => {
              const v = e.target.value.replace(",", ".");
              set("distanceKm", v === "" ? null : (parseFloat(v) as number));
            }}
          />
        </div>
      </div>

      <div className="grid gap-5 rounded-[28px] bg-cream p-5">
      <div>
        <span className="label" id="rating-l">
          איך היה?
        </span>
        <div className="-ms-1.5 flex gap-0.5" role="radiogroup" aria-labelledby="rating-l">
          {[1, 2, 3, 4, 5].map((r) => (
            <button key={r} type="button" role="radio" aria-checked={d.rating === r} aria-label={`${r} מתוך 5`} className={`grid h-11 w-11 place-items-center rounded-full transition-transform active:scale-90 ${(d.rating ?? 0) >= r ? "text-red" : "text-[#d6d5cb]"}`} onClick={() => set("rating", d.rating === r ? null : r)}>
              <Star size={32} />
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="label" htmlFor="f-comp">
          מי היה איתכם
        </label>
        <input id="f-comp" className="field !bg-white" value={d.companions} maxLength={300} onChange={(e) => set("companions", e.target.value)} />
      </div>

      <div>
        <label className="label" htmlFor="f-notes">
          הערות
        </label>
        <textarea id="f-notes" className="field !bg-white min-h-28" value={d.notes} maxLength={5000} onChange={(e) => set("notes", e.target.value)} />
      </div>

      </div>

      <div className="rounded-[28px] bg-cream p-5">
        <span className="label">תמונות</span>
        <div className="flex flex-wrap gap-2">
          {d.photoIds.map((id) => (
            <div key={id} className="relative">
              <PhotoThumb id={id} className="h-20 w-20 rounded-xl object-cover" />
              <button
                type="button"
                className="absolute -top-2 -left-2 rounded-full bg-slate text-paper text-[11px] font-bold px-2 py-1"
                onClick={() => {
                  set("photoIds", d.photoIds.filter((x) => x !== id));
                  if (!initial.photoIds.includes(id)) deletePhoto(id);
                }}
              >
                הסרה
              </button>
            </div>
          ))}
          <label className="h-20 px-4 rounded-2xl bg-olive px-5 grid place-items-center text-[14.5px] font-bold text-white cursor-pointer">
            {busy ? "שומר…" : "הוספת תמונות"}
            <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => onPhotos(e.target.files)} />
          </label>
        </div>
      </div>
      </div>

      {err && (
        <p className="text-danger font-semibold lg:col-span-2" role="alert">
          {err}
        </p>
      )}
      <div className="flex gap-3 sticky [@media(max-height:500px)]:static z-sheet bottom-[var(--nav-total)] lg:bottom-4 lg:col-span-2 lg:mx-auto lg:w-[27rem] glass rounded-full p-1.5">
        <button type="submit" className="btn btn-primary flex-1 min-h-[52px] text-[1.05rem]" disabled={busy}>
          {submitLabel}
        </button>
        <button type="button" className="btn min-h-[52px] text-slate" onClick={onCancel}>
          ביטול
        </button>
      </div>
    </form>
  );
}

