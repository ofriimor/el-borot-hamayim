"use client";
import { useEffect, useState } from "react";

/**
 * Launch screen: the pack and the name stand on the sky, water rises through the letters and lifts the pack,
 * then the whole pool slides up and the app is underneath. About 3 s, once per session; tap to skip.
 * The front water layer carries its own copy of the name in cream, so the letters change colour exactly at the
 * waterline. Every movement is a transform, so it stays smooth while the map loads.
 */
export default function Splash({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t1 = setTimeout(() => setLeaving(true), reduce ? 700 : 2450);
    const t2 = setTimeout(onDone, reduce ? 750 : 3150);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [onDone]);

  return (
    <button
      type="button"
      aria-label="אל בורות המים, כניסה לאפליקציה"
      onClick={() => {
        setLeaving(true);
        setTimeout(onDone, 650);
      }}
      className={`sp z-overlay ${leaving ? "sp-leave" : ""}`}
    >
      <span className="sp-sky">
        <Name className="text-slate" />
      </span>
      <span className="sp-rise sp-back" aria-hidden="true">
        <span />
      </span>
      <span className="sp-rise sp-mid" aria-hidden="true">
        <span />
      </span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/pack-512.png" alt="" className="sp-pack" draggable={false} />
      <span className="sp-rise sp-front" aria-hidden="true">
        <span>
          <span className="sp-still-x">
            <span className="sp-still-y">
              <Name className="text-cream" />
            </span>
          </span>
        </span>
      </span>
      <span className="sp-lip" aria-hidden="true" />
    </button>
  );
}

function Name({ className }: { className: string }) {
  return (
    <span className={`sp-name ${className}`}>
      <span>
        <i>אל בורות</i>
      </span>
      <span>
        <i>המים</i>
      </span>
    </span>
  );
}
