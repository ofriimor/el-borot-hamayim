"use client";
import { useEffect, useState } from "react";
import PackAnimation from "./PackAnimation";

/**
 * Launch screen: just the logo, packing itself on the water-blue ground.
 * ~3.4 s once per session; tap to skip; instant with reduced motion.
 */
export default function Splash({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t1 = setTimeout(() => setLeaving(true), reduce ? 0 : 3400);
    const t2 = setTimeout(onDone, reduce ? 120 : 3900);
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
        backgroundColor: "#9DCFD0",
        backgroundImage: "radial-gradient(70% 45% at 50% 46%, rgba(244,240,230,.75), rgba(244,240,230,0) 70%), url(/brand/contours.svg)",
        backgroundSize: "auto, 560px 560px",
        transition: "opacity .45s ease, transform .5s cubic-bezier(.5,0,.75,0)",
        opacity: leaving ? 0 : 1,
        transform: leaving ? "scale(1.08)" : "none",
      }}
    >
      <div className="relative grid place-items-center">
        <span className="absolute h-[200px] w-[200px] rounded-full border-2 border-cream/80" style={{ opacity: 0, animation: "pa-ring 1.1s 2.05s ease-out forwards" }} />
        <PackAnimation size={230} />
      </div>
    </button>
  );
}
