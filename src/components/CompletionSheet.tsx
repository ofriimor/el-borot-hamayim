"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { buildIndex } from "@/lib/data";
import { formatKm } from "@/lib/geo";
import { savePhoto } from "@/lib/photos";
import { awardsFor, segmentKm } from "@/lib/rewards";
import { actions, today } from "@/lib/store";
import type { Trail } from "@/lib/types";
import { Backpack } from "./brand";

/**
 * Recording a hike. One screen: confirm what was walked, when, and (optionally) how long,
 * a note and photos — with the backpacks it will earn shown before saving.
 * Whole-trail mode explains that every remaining segment will be marked.
 */
export default function CompletionSheet({
  trail,
  trails,
  segmentIds,
  wholeTrail = false,
  completed,
  onClose,
}: {
  trail: Trail;
  trails: Trail[];
  segmentIds: string[];
  wholeTrail?: boolean;
  completed: Set<string>;
  onClose: () => void;
}) {
  const index = useMemo(() => buildIndex(trails), [trails]);
  const ids = wholeTrail ? trail.segments.map((s) => s.id) : segmentIds;
  const segs = trail.segments.filter((s) => ids.includes(s.id));
  const awards = useMemo(() => awardsFor(ids, completed, index), [ids, completed, index]);
  const gain = awards.reduce((a, w) => a + w.breakdown.total, 0);
  const provisional = awards.some((w) => w.breakdown.provisional);
  const already = segs.filter((s) => completed.has(s.id)).length;
  const km = segs.reduce((a, s) => a + (segmentKm(s, trail) ?? 0), 0);

  const [date, setDate] = useState(today());
  const [hours, setHours] = useState("");
  const [mins, setMins] = useState("");
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [more, setMore] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<{ id: string; gain: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const first = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    first.current?.focus();
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      removeEventListener("keydown", k);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const title = wholeTrail ? `${trail.nameHe} — כל השביל` : segs.length === 1 && trail.segments.length > 1 ? `מקטע ${segs[0].n} · ${segs[0].nameHe}` : segs.length > 1 ? `${segs.length} מקטעים` : trail.nameHe;

  async function save() {
    setSaving(true);
    setErr(null);
    try {
      const photoIds: string[] = [];
      for (const f of files.slice(0, 6)) photoIds.push(await savePhoto(f));
      const dur = (Number(hours) || 0) * 60 + (Number(mins) || 0);
      const a = actions.addActivity({
        date,
        title: null,
        segmentIds: ids,
        durationMin: dur > 0 ? dur : null,
        distanceKm: null,
        notes: notes.trim(),
        rating: null,
        companions: "",
        photoIds,
        source: "manual",
        track: null,
        wholeTrailId: wholeTrail ? trail.id : undefined,
        awards,
      });
      setSaved({ id: a.id, gain });
    } catch {
      setErr("השמירה נכשלה. נסו שוב.");
    } finally {
      setSaving(false);
    }
  }

  // Portalled to <body>: the sheet that opens it is its own stacking context (z-sheet),
  // and a modal inside it would sit under the navigation.
  return createPortal(
    <div className="fixed inset-0 z-modal flex items-end justify-center lg:items-center" role="dialog" aria-modal="true" aria-label={saved ? "נשמר ביומן" : "רישום טיול"}>
      <button className="absolute inset-0 bg-slate/45 backdrop-blur-[3px]" aria-label="סגירה" onClick={onClose} tabIndex={-1} />
      <div className="relative w-full max-w-md max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-[28px] lg:rounded-[28px] bg-paper px-5 pt-5 pb-[calc(var(--safe-bottom)+1.25rem)] rise">
        {saved ? (
          <div className="text-center py-2">
            <div className="mx-auto w-fit pop">
              <Backpack size={72} />
            </div>
            <p className="mt-3 font-display text-[2.2rem] leading-none text-slate">
              {saved.gain > 0 ? (
                <>
                  <span className="num signed">+{saved.gain.toLocaleString("he-IL")}</span> מוצ׳ילות
                </>
              ) : (
                "נשמר ביומן"
              )}
            </p>
            <p className="mt-2 text-[14px] text-mute">{saved.gain > 0 ? title : "כבר קיבלתם מוצ׳ילות על המסלול הזה — הטיול נוסף ליומן."}</p>
            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <Link href={`/journal/${saved.id}?share=1`} className="btn btn-accent min-h-[50px]">
                שיתוף
              </Link>
              <Link href={`/journal/${saved.id}`} className="btn btn-quiet bg-white min-h-[50px]">
                ליומן
              </Link>
            </div>
            <button onClick={onClose} className="mt-2 min-h-[44px] w-full text-[14px] font-bold text-mute">
              סגירה
            </button>
          </div>
        ) : (
          <>
            <p className="text-[13px] font-bold text-mute">{trail.segments.length > 1 && !wholeTrail ? trail.nameHe : "רישום טיול"}</p>
            <h2 className="mt-0.5 text-[1.6rem] leading-tight text-slate">{title}</h2>
            {km > 0 && (
              <p className="mt-1 text-[14px] text-mute">
                <span className="num">{formatKm(km, km < 20 ? 1 : 0)}</span> ק״מ
              </p>
            )}

            {wholeTrail && (
              <p className="mt-3 rounded-2xl bg-sand px-4 py-3 text-[14px] text-ink">
                כל {trail.segments.length} המקטעים יסומנו כהושלמו{already ? ` (${already} כבר סומנו — הם לא ייספרו שוב)` : ""}.
              </p>
            )}

            <div className="mt-4 flex items-center justify-between rounded-2xl tile-sky px-4 py-3 text-slate">
              <span className="text-[14px] font-bold">{gain > 0 ? "תקבלו" : "אין מוצ׳ילות חדשות"}</span>
              <span className="flex items-center gap-2">
                {gain > 0 && <span className="num signed text-[1.6rem] leading-none">+{gain.toLocaleString("he-IL")}</span>}
                <Backpack size={30} />
              </span>
            </div>
            {provisional && gain > 0 && <p className="mt-1.5 text-[12px] text-mute">ניקוד זמני — חסרים נתוני קושי או עלייה למסלול.</p>}

            <label className="label mt-5" htmlFor="c-date">
              תאריך
            </label>
            <input id="c-date" type="date" className="field" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />

            {!more ? (
              <button className="mt-3 min-h-[44px] text-[14px] font-bold text-red-ink" onClick={() => setMore(true)}>
                הוספת משך, הערה ותמונות
              </button>
            ) : (
              <div className="mt-4 grid gap-4">
                <div>
                  <span className="label">משך בפועל (רשות)</span>
                  <div className="flex items-center gap-2" dir="rtl">
                    <input aria-label="שעות" inputMode="numeric" className="field w-20 text-center" placeholder="שעות" value={hours} onChange={(e) => setHours(e.target.value.replace(/\D/g, "").slice(0, 2))} />
                    <span className="text-mute">:</span>
                    <input aria-label="דקות" inputMode="numeric" className="field w-20 text-center" placeholder="דקות" value={mins} onChange={(e) => setMins(e.target.value.replace(/\D/g, "").slice(0, 2))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="c-notes">
                    הערה (רשות)
                  </label>
                  <textarea id="c-notes" className="field min-h-[84px]" value={notes} onChange={(e) => setNotes(e.target.value.slice(0, 1000))} />
                </div>
                <div>
                  <span className="label">תמונות (רשות)</span>
                  <label className="btn btn-quiet bg-white cursor-pointer">
                    {files.length ? `${files.length} תמונות נבחרו` : "בחירת תמונות"}
                    <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => setFiles([...(e.target.files ?? [])].slice(0, 6))} />
                  </label>
                </div>
              </div>
            )}

            {err && <p className="mt-3 text-[14px] text-danger">{err}</p>}
            <div className="mt-5 grid grid-cols-[1fr_auto] gap-2.5">
              <button ref={first} className="btn btn-accent min-h-[52px] text-[1.02rem]" disabled={saving || !date} onClick={save}>
                {saving ? "שומר…" : "שמירה"}
              </button>
              <button className="btn btn-quiet bg-white min-h-[52px]" onClick={onClose}>
                ביטול
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
