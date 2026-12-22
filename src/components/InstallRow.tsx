"use client";
import { useEffect, useState } from "react";

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let waiting: Prompt | null = null;
const subs = new Set<() => void>();
if (typeof window !== "undefined")
  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // offered here, in the passport, instead of a banner over the map
    waiting = e as Prompt;
    subs.forEach((f) => f());
  });

/** Puts the app on the home screen. Hidden once it is there, and where the browser has no way to do it. */
export default function InstallRow() {
  const [kind, setKind] = useState<"none" | "button" | "ios">("none");
  useEffect(() => {
    const look = () => {
      const inside = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
      setKind(inside ? "none" : waiting ? "button" : ios ? "ios" : "none");
    };
    look();
    subs.add(look);
    return () => void subs.delete(look);
  }, []);
  if (kind === "none") return null;
  return (
    <section className="mt-8 flex items-center gap-4 rounded-[26px] bg-cream p-4" aria-labelledby="inst-h">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/icon-192.png" alt="" width={56} height={56} className="h-14 w-14 rounded-[14px]" />
      <div className="min-w-0 flex-1">
        <h2 id="inst-h" className="text-[1.1rem] leading-tight text-slate">
          על מסך הבית
        </h2>
        <p className="mt-0.5 text-[14px] leading-snug text-mute">{kind === "ios" ? "בדפדפן: כפתור השיתוף, ואז ״הוספה למסך הבית״." : "נפתח כמו אפליקציה, וגם בלי קליטה."}</p>
      </div>
      {kind === "button" && (
        <button
          className="btn btn-dark min-h-[46px] shrink-0"
          onClick={async () => {
            const p = waiting;
            if (!p) return;
            await p.prompt();
            await p.userChoice.catch(() => null);
            waiting = null;
            subs.forEach((f) => f());
          }}
        >
          הוספה
        </button>
      )}
    </section>
  );
}
