"use client";
import { useEffect, useState } from "react";
import { LogoMark } from "./brand";

/**
 * In-app launch moment (the OS PWA launch screen is the static manifest colour + icon).
 * The trail marking is painted stripe by stripe, the name settles in, and the splash
 * dissolves into the app. ~1.2 s, once per session, tap to skip, instant with reduced motion.
 */
export default function Splash({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t1 = setTimeout(() => setLeaving(true), reduce ? 0 : 950);
    const t2 = setTimeout(onDone, reduce ? 120 : 1250);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [onDone]);

  return (
    <button
      type="button"
      aria-label="כניסה לאפליקציה"
      onClick={() => {
        setLeaving(true);
        setTimeout(onDone, 220);
      }}
      className="fixed inset-0 z-overlay flex flex-col items-center justify-center bg-slate"
      style={{ transition: "opacity .3s ease, transform .3s ease", opacity: leaving ? 0 : 1, transform: leaving ? "scale(1.03)" : "none" }}
    >
      <LogoMark size={112} animated tile={false} />
      <span className="mt-5 font-display text-[2rem] leading-none text-paper" style={{ animation: "word-in .45s .5s cubic-bezier(.22,1,.36,1) both" }}>
        אל בורות המים
      </span>
    </button>
  );
}
