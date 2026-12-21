"use client";
import { useEffect, useState } from "react";
import PackAnimation from "./PackAnimation";

/**
 * Launch screen: just the logo, packing itself on the water-blue ground.
 * ~2.7 s once per session; tap to skip; instant with reduced motion.
 */
export default function Splash({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t1 = setTimeout(() => setLeaving(true), reduce ? 0 : 2700);
    const t2 = setTimeout(onDone, reduce ? 120 : 3150);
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
        setTimeout(onDone, 300);
      }}
      className="fixed inset-0 z-overlay grid place-items-center overflow-hidden"
      style={{
        background: "#C6E3F1",
        transition: "opacity .45s ease, transform .5s cubic-bezier(.5,0,.75,0)",
        opacity: leaving ? 0 : 1,
        transform: leaving ? "scale(1.08)" : "none",
      }}
    >
      <div className="relative grid place-items-center">
        <PackAnimation size={230} />
      </div>
    </button>
  );
}
