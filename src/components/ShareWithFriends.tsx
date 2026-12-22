"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { isShared, shareActivity, socialConfigured, unshareActivity, useSession, type SharedActivity } from "@/lib/social";

/** Opt-in: publish this one hike (title, distance, date, backpacks — no map, no track) to friends and rooms. */
export default function ShareWithFriends({ a }: { a: Omit<SharedActivity, "id" | "user_id"> }) {
  const s = useSession();
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (s.user) isShared(a.local_id).then(setOn);
  }, [s.user, a.local_id]);
  if (!socialConfigured) return null;
  if (!s.user)
    return (
      <p className="text-[14px] text-mute">
        <Link href="/social" className="link">
          התחברו
        </Link>{" "}
        כדי לשתף טיולים עם מוצ׳ילרים וחדרים.
      </p>
    );
  return (
    <div className="flex items-center gap-3 rounded-[18px] bg-white px-4 py-3 shadow-[inset_0_0_0_1px_rgba(41,62,67,.07)]">
      <div className="min-w-0 flex-1">
        <div className="font-bold text-slate text-[15px]">שיתוף עם מוצ׳ילרים וחדרים</div>
        <div className="text-[12.5px] text-mute">{s.profile?.show_activities ? "שם, מרחק, תאריך ומוצ׳ילות — בלי מפה." : "יוצג רק אם תפעילו ״להציג טיולים ששיתפתי״ בפרופיל."}</div>
      </div>
      <button
        role="switch"
        aria-checked={!!on}
        disabled={busy || on === null}
        onClick={async () => {
          setBusy(true);
          try {
            if (on) await unshareActivity(a.local_id);
            else await shareActivity(a);
            setOn(!on);
          } finally {
            setBusy(false);
          }
        }}
        className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${on ? "bg-olive" : "bg-slate/20"}`}
      >
        <span className="sr-only">שיתוף</span>
        <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "start-7" : "start-1"}`} />
      </button>
    </div>
  );
}
