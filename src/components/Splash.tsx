"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/** The view in three layers of one frame: before the sun, with the sun, and the pack. */
const LAYERS = ["dawn", "day", "pack"] as const;

/**
 * Launch screen, like the title of a film: the sun comes up over the Eilat mountains, the pack waits by the path on the
 * nearest ridge, and the name stands in the open sky. Then a soft change to the app. 2.9 s, once per session; a tap
 * goes straight in. The view is the real terrain, rendered from measured heights (scripts/opening.py). Its sky begins
 * in the app's own blue, so it opens and closes without a cut.
 */
export default function Splash({ onDone }: { onDone: () => void }) {
  const view = useRef<HTMLSpanElement>(null);
  const [phase, setPhase] = useState<"wait" | "on" | "out">("wait");
  const end = useRef<ReturnType<typeof setTimeout>>(undefined);
  const leave = useCallback(() => {
    if (end.current) return;
    setPhase("out");
    end.current = setTimeout(onDone, 620);
  }, [onDone]);

  useEffect(() => {
    let gone = false;
    let t: ReturnType<typeof setTimeout>;
    const start = () => {
      if (gone) return;
      gone = true;
      setPhase((p) => (p === "wait" ? "on" : p));
      t = setTimeout(leave, 2300);
    };
    // The name and the view come together; a slow network does not hold the app back.
    const late = setTimeout(start, 900);
    Promise.all([...(view.current?.querySelectorAll("img") ?? [])].map((i) => i.decode())).then(start, start);
    return () => {
      gone = true;
      clearTimeout(t);
      clearTimeout(late);
    };
  }, [leave]);
  useEffect(() => () => clearTimeout(end.current), []);

  return (
    <button type="button" aria-label="אל בורות המים, כניסה לאפליקציה" onClick={leave} className="sp z-overlay" data-phase={phase}>
      <span className="sp-view" ref={view}>
        {LAYERS.map((l) => (
          <picture key={l} className={`sp-${l}`}>
            <source media="(orientation: landscape)" srcSet={`/brand/opening-wide-${l}.webp`} />
            <img src={`/brand/opening-phone-${l}.webp`} alt="" fetchPriority="high" draggable={false} />
          </picture>
        ))}
      </span>
      <span className="sp-name">אל בורות המים</span>
    </button>
  );
}
