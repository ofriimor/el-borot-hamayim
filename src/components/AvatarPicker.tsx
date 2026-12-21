"use client";
import { useEffect, useState } from "react";
import { localAvatar, setAvatar } from "@/lib/social";

/** Your picture, with a "+" to pick one. Signed in it goes to your profile (friends see it); otherwise it stays on this device. */
export default function AvatarPicker({ name, url }: { name: string; url: string | null }) {
  const [local, setLocal] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  useEffect(() => setLocal(localAvatar()), []);
  const src = url ?? local;
  return (
    <label className="relative block h-16 w-16 shrink-0 cursor-pointer" aria-label="החלפת תמונת הפרופיל">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className={`h-16 w-16 rounded-full object-cover shadow-[0_0_0_3px_#fff,0_8px_18px_-8px_rgba(37,60,64,.5)] ${busy ? "opacity-50" : ""}`} />
      ) : (
        <span className="grid h-16 w-16 place-items-center rounded-full bg-red font-display text-[1.75rem] font-extrabold text-white shadow-[0_8px_18px_-8px_rgba(37,60,64,.4)]" aria-hidden="true">
          {name.trim().charAt(0) || "מ"}
        </span>
      )}
      <span className={`absolute -bottom-1.5 -left-1.5 grid h-[26px] w-[26px] place-items-center rounded-full shadow-[0_2px_6px_rgba(37,60,64,.35)] ${err ? "bg-slate text-white" : "bg-cream text-slate"}`} aria-hidden="true">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
      </span>
      {err && <span className="absolute top-full mt-1 whitespace-nowrap text-[12px] font-semibold text-danger" role="alert">לא הצלחנו להעלות</span>}
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setBusy(true);
          setErr(false);
          try {
            setLocal(await setAvatar(f));
          } catch {
            setErr(true);
          } finally {
            setBusy(false);
          }
        }}
      />
    </label>
  );
}

