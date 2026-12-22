"use client";
import { useEffect, useRef, useState } from "react";
import { avatarSrc, NAOMI, naomiSrc } from "@/lib/avatars";
import { avatarSeed, localAvatar, setAvatar, setPortrait } from "@/lib/social";

/** Your picture. Everyone starts with a portrait of Naomi Shemer; tap to choose another one or a photo.
 *  Signed in it goes to your profile (friends see it); otherwise it stays on this device. */
export default function AvatarPicker({ userId, url }: { userId?: string; url: string | null }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [mine, setMine] = useState<{ url: string | null; seed: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  useEffect(() => setMine({ url: localAvatar(), seed: avatarSeed() }), []);
  const src = userId ? avatarSrc(url, userId) : mine ? avatarSrc(mine.url, mine.seed) : null;

  async function pick(run: () => Promise<string>) {
    setBusy(true);
    setErr(false);
    try {
      const u = await run();
      setMine((m) => (m ? { ...m, url: u } : m));
      dlg.current?.close();
    } catch {
      setErr(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="relative block h-16 w-16 shrink-0 rounded-full" aria-label="החלפת תמונת הפרופיל" aria-haspopup="dialog" onClick={() => dlg.current?.showModal()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src && <img src={src} alt="" className="h-16 w-16 rounded-full object-cover shadow-[0_0_0_3px_#fff,0_8px_18px_-8px_rgba(37,60,64,.5)]" />}
        <span className="absolute -bottom-1.5 -left-1.5 grid h-[26px] w-[26px] place-items-center rounded-full bg-cream text-slate shadow-[0_2px_6px_rgba(37,60,64,.35)]" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" /></svg>
        </span>
      </button>
      <dialog ref={dlg} aria-labelledby="av-h" className="sheet-dialog" onClick={(e) => e.target === dlg.current && dlg.current.close()}>
        <div className="p-6">
          <h2 id="av-h" className="text-[1.45rem] leading-tight text-slate">מי אתם היום?</h2>
          <p className="mt-1 text-[14.5px] leading-snug text-mute">נעמי שמר, שכתבה את ״אל בורות המים״.</p>
          <ul className="mt-5 grid grid-cols-3 gap-4">
            {NAOMI.map((n) => (
              <li key={n} className="grid place-items-center">
                <button type="button" disabled={busy} aria-label={`דיוקן ${n}`} aria-pressed={src === naomiSrc(n)} className={`rounded-full p-1 transition-transform active:scale-95 ${src === naomiSrc(n) ? "shadow-[0_0_0_3px_var(--color-olive)]" : ""}`} onClick={() => pick(() => setPortrait(n))}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={naomiSrc(n)} alt="" width={78} height={78} className="rounded-full" />
                </button>
              </li>
            ))}
            <li className="grid place-items-center">
              <label className={`grid h-[78px] w-[78px] cursor-pointer place-items-center rounded-full bg-sky text-center text-[13px] font-semibold leading-tight text-slate focus-within:shadow-[0_0_0_3px_var(--color-slate)] ${busy ? "opacity-60" : ""}`}>
                תמונה
                <br />
                שלי
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  disabled={busy}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) pick(() => setAvatar(f));
                  }}
                />
              </label>
            </li>
          </ul>
          {err && (
            <p className="mt-4 text-center text-[14px] font-semibold text-danger" role="alert">
              לא הצלחנו לשמור. נסו שוב.
            </p>
          )}
          <button type="button" className="btn mt-5 min-h-[50px] w-full bg-white text-slate" onClick={() => dlg.current?.close()}>
            סגירה
          </button>
        </div>
      </dialog>
    </>
  );
}
