"use client";
import { useEffect, useState } from "react";
import { LogoMark } from "./brand";

/**
 * In-app launch moment. The pack drops onto the cream ground and settles, its lid bounces,
 * the sun rises in the front pocket and the trail draws itself up to it — then the name.
 * ~1.5 s, once per session, tap to skip, instant with reduced motion.
 */
export default function Splash({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t1 = setTimeout(() => setLeaving(true), reduce ? 0 : 1350);
    const t2 = setTimeout(onDone, reduce ? 120 : 1700);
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
      className="fixed inset-0 z-overlay flex flex-col items-center justify-center overflow-hidden"
      style={{
        background: "radial-gradient(120% 70% at 50% 0%, #DCEBF1 0%, #F7F3EE 62%)",
        transition: "opacity .35s ease, transform .35s ease",
        opacity: leaving ? 0 : 1,
        transform: leaving ? "scale(1.04)" : "none",
      }}
    >
      <LogoMark size={150} animated tile={false} />
      <span className="mt-4 font-display text-[2.1rem] leading-none text-slate" style={{ animation: "word-in .5s .8s cubic-bezier(.22,1,.36,1) both" }}>
        אל בורות המים
      </span>
      <span className="mt-2 text-[15px] font-medium text-mute" style={{ animation: "word-in .5s .95s cubic-bezier(.22,1,.36,1) both" }}>
        דרכון הטיולים של ישראל
      </span>
    </button>
  );
}
