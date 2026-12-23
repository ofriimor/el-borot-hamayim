"use client";
import { useEffect, useRef, useState } from "react";
import { getPhoto } from "@/lib/photos";
import { CARD_SIZE, canvasToBlob, compactRoute, encodeSummary, renderCard, type CardData, type CardFormat, type CardOptions, type CardTemplate, type PublicSummary } from "@/lib/shareCard";
import type { Photo } from "@/lib/types";
import { trimEnds } from "@/lib/geo";
import { Backpack } from "./brand";
import PhotoThumb from "./PhotoThumb";

/** Licensed trail photos are fetched as blobs (Wikimedia serves CORS), so the canvas stays exportable. */
const got = new Map<string, Blob>();
async function fetchBlob(url: string): Promise<Blob | null> {
  const had = got.get(url);
  if (had) return had;
  try {
    const r = await fetch(url, { mode: "cors" });
    if (!r.ok) return null;
    const b = await r.blob();
    got.set(url, b);
    return b;
  } catch {
    return null;
  }
}

const TEMPLATES: { v: CardTemplate; l: string }[] = [
  { v: "landscape", l: "נוף" },
  { v: "cartographic", l: "מפה" },
  { v: "achievement", l: "הישג" },
];

export default function ShareStudio({ data, photoIds, fileBase, trailPhoto }: { data: CardData; photoIds: string[]; fileBase: string; trailPhoto?: Photo | null }) {
  const canLandscape = photoIds.length > 0 || !!trailPhoto;
  const [o, setO] = useState<Omit<CardOptions, "photo">>({
    template: canLandscape ? "landscape" : "cartographic",
    format: "story",
    showDistance: true,
    showDuration: true,
    showElevation: true,
    showPoints: true,
    showRoute: true,
    hideEndpoints: true,
  });
  const [photoId, setPhotoId] = useState<string | null>(() => photoIds[0] ?? (trailPhoto ? "trail" : null));
  const [upload, setUpload] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const packRef = useRef<HTMLDivElement>(null);
  const blobRef = useRef<Blob | null>(null);

  useEffect(() => {
    let alive = true;
    let url: string | null = null;
    (async () => {
      setBusy(true);
      try {
        let photo: Blob | null = null;
        if (o.template === "landscape") {
          if (upload) photo = upload;
          else if (photoId === "trail" && trailPhoto) {
            photo = await fetchBlob(trailPhoto.url);
            if (!photo && alive) setMsg("תמונת המסלול לא נטענה. הכרטיס נוצר בלעדיה.");
          } else if (photoId) photo = (await getPhoto(photoId)) ?? null;
        }
        const svg = packRef.current?.innerHTML ?? "";
        const svgFull = svg.includes("xmlns") ? svg : svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
        const c = await renderCard(data, { ...o, photo, photoCredit: !upload && photoId === "trail" && trailPhoto ? `${trailPhoto.credit} · Wikimedia Commons` : null }, svgFull);
        const blob = await canvasToBlob(c);
        if (!alive) return;
        blobRef.current = blob;
        url = URL.createObjectURL(blob);
        setPreview(url);
      } catch {
        if (alive) setMsg("יצירת הכרטיס נכשלה");
      } finally {
        if (alive) setBusy(false);
      }
    })();
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [data, o, photoId, upload, trailPhoto]);

  const fname = `${fileBase}-${CARD_SIZE[o.format].join("x")}.png`;

  function download() {
    if (!blobRef.current) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blobRef.current);
    a.download = fname;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  async function share() {
    if (!blobRef.current) return;
    const file = new File([blobRef.current], fname, { type: "image/png" });
    const payload = { files: [file], title: data.trailName };
    if (navigator.canShare?.(payload)) {
      try {
        await navigator.share(payload);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setMsg("השיתוף בוטל או נכשל");
      }
    } else {
      setMsg("הדפדפן לא תומך בשיתוף קבצים. הורידו את התמונה ושתפו ממנה.");
    }
  }

  async function makeLink() {
    const s: PublicSummary = { n: data.trailName, d: data.date };
    if (data.segmentsLine) s.s = data.segmentsLine;
    if (o.showDistance && data.distanceKm != null) s.km = +data.distanceKm.toFixed(1);
    if (o.showDuration && data.durationMin != null) s.min = data.durationMin;
    if (o.showElevation && data.elevationM != null) s.el = data.elevationM;
    if (o.showPoints && data.points != null) s.p = data.points;
    if (o.showRoute && data.route.length) s.r = compactRoute(o.hideEndpoints && data.routeIsTrack ? data.route.map((l) => trimEnds(l, 0.1)) : data.route);
    const url = `${location.origin}/share#${encodeSummary(s)}`;
    setLink(url);
    try {
      await navigator.clipboard.writeText(url);
      setMsg("הקישור הועתק. הוא מכיל רק את מה שבחרתם להציג.");
    } catch {
      setMsg("הקישור נוצר. העתיקו אותו מהשדה.");
    }
  }

  const Toggle = ({ k, label }: { k: keyof typeof o; label: string }) => (
    <button type="button" className="chip" aria-pressed={!!o[k]} onClick={() => setO((x) => ({ ...x, [k]: !x[k] }))}>
      {label}
    </button>
  );

  return (
    <div className="grid gap-6 sm:grid-cols-[minmax(0,300px)_1fr] sm:items-start lg:grid-cols-1">
      <div ref={packRef} className="hidden" aria-hidden="true">
        <Backpack size={100} />
      </div>
      <div className={`mx-auto w-full ${o.format === "story" ? "max-w-[300px]" : o.format === "portrait" ? "max-w-[320px]" : "max-w-[340px]"}`}>
        <div className={`relative overflow-hidden rounded-[20px] bg-sand shadow-[0_10px_40px_rgba(31,42,46,0.14)] ${o.format === "story" ? "aspect-[9/16]" : o.format === "portrait" ? "aspect-[4/5]" : "aspect-square"}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {preview && <img src={preview} alt={`כרטיס שיתוף: ${data.trailName}`} className={`h-full w-full transition-opacity ${busy ? "opacity-60" : ""}`} />}
        </div>
      </div>
      <div className="grid gap-5">
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="תבנית">
          {TEMPLATES.map((t) => (
            <button key={t.v} type="button" role="radio" className="chip min-h-[44px] px-5" aria-checked={o.template === t.v} onClick={() => setO((x) => ({ ...x, template: t.v }))}>
              {t.l}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {([["story", "סטורי"], ["portrait", "פוסט"], ["square", "ריבוע"]] as [CardFormat, string][]).map(([f, l]) => (
            <button key={f} type="button" className="chip" aria-pressed={o.format === f} onClick={() => setO((x) => ({ ...x, format: f }))}>
              {l}
            </button>
          ))}
        </div>
        <fieldset>
          <legend className="eyebrow mb-2">מה להציג</legend>
          <div className="flex flex-wrap gap-2">
            <Toggle k="showDistance" label="מרחק" />
            {data.durationMin != null && <Toggle k="showDuration" label="משך" />}
            {data.elevationM != null && <Toggle k="showElevation" label="עלייה" />}
            <Toggle k="showPoints" label="מוצ׳ילות" />
            <Toggle k="showRoute" label="קו המסלול" />
            {data.routeIsTrack && <Toggle k="hideEndpoints" label="הסתרת נקודות התחלה וסיום" />}
          </div>
        </fieldset>
        {o.template === "landscape" && (
        <fieldset>
          <legend className="eyebrow mb-2">תמונה</legend>
          <div className="flex flex-wrap gap-2 items-center">
            {trailPhoto && (
              <button type="button" onClick={() => (setUpload(null), setPhotoId("trail"))} aria-pressed={photoId === "trail" && !upload} className={`rounded-xl overflow-hidden ring-2 ${photoId === "trail" && !upload ? "ring-red" : "ring-transparent"}`} aria-label="תמונת המסלול">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={trailPhoto.small ?? trailPhoto.url} alt="" className="h-11 w-11 object-cover" />
              </button>
            )}
            {photoIds.map((id) => (
              <button key={id} type="button" onClick={() => (setUpload(null), setPhotoId(id))} aria-pressed={photoId === id} className={`rounded-xl overflow-hidden ring-2 ${photoId === id ? "ring-red" : "ring-transparent"}`} aria-label="שימוש בתמונה כרקע">
                <PhotoThumb id={id} className="h-11 w-11 object-cover" />
              </button>
            ))}
            <label className="chip cursor-pointer">
              העלאת תמונה
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files?.[0] && (setPhotoId(null), setUpload(e.target.files[0]))} />
            </label>
          </div>
        </fieldset>
        )}
        <div className="grid grid-cols-2 gap-2 min-[360px]:grid-cols-[1fr_auto_auto]">
          <button className="btn btn-primary min-h-[52px] max-[359px]:col-span-2" onClick={share} disabled={busy || !preview}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v6a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-6" /></svg>
            שיתוף
          </button>
          <button className="btn btn-dark min-h-[52px] px-4" onClick={download} disabled={busy || !preview} aria-label="שמירה של התמונה">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14" /></svg>
            שמירה
          </button>
          <button className="btn min-h-[52px] bg-white px-4 text-slate shadow-[inset_0_0_0_1.5px_rgba(126,144,106,.45)]" onClick={makeLink}>
            קישור
          </button>
        </div>
        {link && <input readOnly className="field text-sm" dir="ltr" value={link} onFocus={(e) => e.target.select()} aria-label="קישור ציבורי" />}
        {msg && (
          <p className="text-sm text-mute" role="status">
            {msg}
          </p>
        )}
      </div>
    </div>
  );
}
