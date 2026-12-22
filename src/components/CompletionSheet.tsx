"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { buildIndex } from "@/lib/data";
import { formatKm } from "@/lib/geo";
import { savePhoto } from "@/lib/photos";
import { awardsFor, segmentKm } from "@/lib/rewards";
import { actions, today, validDate } from "@/lib/store";
import { saveErrorText } from "@/lib/saveError";
import { useBackCloses } from "@/lib/useBackCloses";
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
  minutes = 0,
  onClose,
}: {
  trail: Trail;
  trails: Trail[];
  segmentIds: string[];
  wholeTrail?: boolean;
  completed: Set<string>;
  /** Known walking time, when the walk was followed live. */
  minutes?: number;
  onClose: () => void;
}) {
  const index = useMemo(() => buildIndex(trails), [trails]);
  const ids = wholeTrail ? trail.segments.map((s) => s.id) : segmentIds;
  const segs = trail.segments.filter((s) => ids.includes(s.id));
  const awards = useMemo(() => awardsFor(ids, completed, index), [ids, completed, index]);
  const gain = awards.reduce((a, w) => a + w.breakdown.total, 0);
  const already = segs.filter((s) => completed.has(s.id)).length;
  const km = segs.reduce((a, s) => a + (segmentKm(s, trail) ?? 0), 0);

  const [date, setDate] = useState(today());
  const [hours, setHours] = useState(minutes >= 60 ? String(Math.floor(minutes / 60)) : "");
  const [mins, setMins] = useState(minutes ? String(minutes % 60) : "");
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<{ id: string; gain: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const first = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  // A double tap on "save" would land on what replaces the button.
  const settled = useRef(0);
  const dismiss = () => Date.now() - settled.current > 600 && onClose();
  useBackCloses(onClose);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    return () => from?.focus?.({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (saved) panel.current?.querySelector<HTMLElement>("a, button")?.focus({ preventScroll: true });
  }, [saved]);
  useEffect(() => {
    first.current?.focus({ preventScroll: true });
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if (e.key !== "Tab" || !panel.current) return;
      // Tab stays inside the sheet.
      const all = [...panel.current.querySelectorAll<HTMLElement>("a, button:not(:disabled), input, textarea")];
      const at = all.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (at <= 0 ? all.length - 1 : at - 1) : at < 0 || at === all.length - 1 ? 0 : at + 1;
      if (at < 0 || (e.shiftKey ? at === 0 : at === all.length - 1)) {
        e.preventDefault();
        all[next]?.focus();
      }
    };
    addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      removeEventListener("keydown", k);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const title = wholeTrail ? trail.nameHe : segs.length === 1 && trail.segments.length > 1 ? `מקטע ${segs[0].n} · ${segs[0].nameHe}` : segs.length > 1 ? `${segs.length} מקטעים` : trail.nameHe;

  async function save() {
    if (saving || saved) return;
    if (!validDate(date) || date > today()) return setErr("בחרו תאריך עד היום.");
    if (Number(mins) > 59) return setErr("בדקות אפשר לרשום עד 59.");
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
      settled.current = Date.now();
      setSaved({ id: a.id, gain });
    } catch (e) {
      setErr(saveErrorText(e));
    } finally {
      setSaving(false);
    }
  }

  // Portalled to <body>: the sheet that opens it is its own stacking context (z-sheet),
  // and a modal inside it would sit under the navigation.
  return createPortal(
    <div className="fixed inset-0 z-modal flex items-end justify-center lg:items-center" role="dialog" aria-modal="true" aria-label={saved ? "נשמר ביומן" : "רישום טיול"}>
      <button className="absolute inset-0 bg-slate/45 backdrop-blur-[3px] dim-in" aria-label="סגירה" onClick={dismiss} tabIndex={-1} />
      <div ref={panel} className="relative w-full max-w-md max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-[30px] lg:rounded-[30px] bg-[#FBFAF6] px-5 pt-3 shadow-[0_-12px_40px_-12px_rgba(37,60,64,.35)] pb-[calc(var(--safe-bottom)+1.25rem)] sheet-up">
        {saved ? (
          <div className="text-center py-2">
            <div className="mx-auto w-fit pop">
              <Backpack size={44} />
            </div>
            <p className="mt-2 font-display text-[1.3rem] font-bold leading-tight text-slate">
              {saved.gain > 0 ? (
                <>
                  <span className="num signed">+{saved.gain.toLocaleString("he-IL")}</span> מוצ׳ילות
                </>
              ) : (
                "נשמר ביומן"
              )}
            </p>
            <p className="mt-1 text-[14px] text-mute">{saved.gain > 0 ? title : "כבר קיבלתם מוצ׳ילות על המסלול הזה. הטיול נוסף ליומן."}</p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <Link replace href={`/journal/${saved.id}?share=1`} className="btn btn-accent min-h-[48px]">
                שיתוף
              </Link>
              <Link replace href={`/journal/${saved.id}`} className="btn btn-dark min-h-[48px]">
                ליומן
              </Link>
            </div>
            <button onClick={dismiss} className="mt-2 min-h-[44px] w-full text-[14px] font-bold text-mute">
              סגירה
            </button>
          </div>
        ) : (
          <>
            <span aria-hidden="true" className="mx-auto mb-3 block h-[5px] w-10 rounded-full bg-slate/20" />
            <p className="text-[13px] font-bold text-mute">{trail.segments.length > 1 && !wholeTrail ? trail.nameHe : "רישום טיול"}</p>
            <h2 className="mt-0.5 text-[1.6rem] leading-tight text-slate">{title}</h2>
            {km > 0 && (
              <p className="mt-1 text-[14px] text-mute">
                <span className="num">{formatKm(km, km < 20 ? 1 : 0)}</span> ק״מ
              </p>
            )}

            {wholeTrail && (
              <p className="mt-3 rounded-2xl bg-sand px-4 py-3 text-[14px] text-ink">
                כל {trail.segments.length} המקטעים יסומנו כהושלמו{already ? ` (${already} כבר סומנו ולא ייספרו שוב)` : ""}.
              </p>
            )}

            <div className="mt-4 flex items-center justify-between rounded-[20px] tile-deep px-4 py-3">
              <span className="text-[14px] font-bold text-cream/85">{gain > 0 ? "תקבלו" : "אין מוצ׳ילות חדשות"}</span>
              <span className="flex items-center gap-2">
                {gain > 0 && <span className="num signed text-[1.6rem] leading-none text-cream">+{gain.toLocaleString("he-IL")}</span>}
                <Backpack size={30} />
              </span>
            </div>

            <div className="mt-4 overflow-hidden rounded-[20px] bg-white shadow-[0_1px_2px_rgba(37,60,64,.06),inset_0_0_0_1px_rgba(37,60,64,.06)]">
              <label className="flex min-h-[56px] items-center gap-3 px-4" htmlFor="c-date">
                <span className="text-[15px] font-semibold text-slate">תאריך</span>
                <input id="c-date" type="date" className="date-plain ms-auto" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
              </label>
              <div className="flex min-h-[56px] items-center gap-3 border-t border-rule px-4">
                <span className="text-[15px] font-semibold text-slate">משך</span>
                <div className="ms-auto flex items-center gap-1.5" dir="rtl">
                  <input aria-label="שעות" inputMode="numeric" className="h-10 w-14 rounded-xl bg-cream text-center text-[16px] text-slate outline-none" placeholder="0" value={hours} onChange={(e) => setHours(e.target.value.replace(/\D/g, "").slice(0, 2))} />
                  <span className="text-[13px] text-mute">ש׳</span>
                  <input aria-label="דקות" inputMode="numeric" className="ms-2 h-10 w-14 rounded-xl bg-cream text-center text-[16px] text-slate outline-none" placeholder="00" value={mins} onChange={(e) => setMins(e.target.value.replace(/\D/g, "").slice(0, 2))} />
                  <span className="text-[13px] text-mute">דק׳</span>
                </div>
              </div>
              <div className="border-t border-rule px-4 py-3">
                <label className="text-[15px] font-semibold text-slate" htmlFor="c-notes">
                  הערה
                </label>
                <textarea id="c-notes" className="mt-1.5 block min-h-[72px] w-full resize-none rounded-xl bg-cream px-3 py-2 text-[16px] text-slate outline-none" placeholder="איך היה?" value={notes} onChange={(e) => setNotes(e.target.value.slice(0, 1000))} />
              </div>
            </div>

            <label className="mt-3 flex min-h-[88px] cursor-pointer items-center gap-4 rounded-[20px] border-2 border-dashed border-olive/60 bg-leaf px-4 py-3 transition-colors active:bg-olive/15">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-olive text-white">
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.8l1.4-2h4.6l1.4 2h1.8A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5v-8Z" />
                  <circle cx="12" cy="12.5" r="3.3" />
                </svg>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15.5px] font-bold text-slate">{files.length ? `${files.length} תמונות נבחרו` : "הוספת תמונות מהטיול"}</span>
                <span className="block text-[13px] text-olive-ink">{files.length ? "לחיצה להחלפה" : "עד 6 תמונות · נשמרות רק במכשיר"}</span>
              </span>
              <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => setFiles([...(e.target.files ?? [])].slice(0, 6))} />
            </label>

            {err && <p role="alert" className="mt-3 text-[14px] font-semibold text-danger">{err}</p>}
            <div className="mt-5 grid grid-cols-[1fr_auto] gap-2.5">
              <button ref={first} className="btn btn-primary min-h-[54px] text-[1.05rem]" disabled={saving || !date} onClick={save}>
                {saving ? "שומר…" : "שמירה"}
              </button>
              <button className="btn min-h-[54px] bg-cream text-slate" onClick={onClose}>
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
