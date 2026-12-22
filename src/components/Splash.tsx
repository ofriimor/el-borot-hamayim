"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Launch screen, like the title of a film: first light over the Eilat mountains, the pack standing on the
 * ridge, the name in the open sky, a slow settling move, and a soft change to the app. 2.6 s, once per session; a tap goes straight in. Nothing else happens.
 * The view is the real terrain, rendered from measured heights (scripts/opening.py). Its sky begins in the app's own
 * blue, so it opens and closes without a cut.
 */
export default function Splash({ onDone }: { onDone: () => void }) {
  const img = useRef<HTMLImageElement>(null);
  const pack = useRef<HTMLImageElement>(null);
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
      t = setTimeout(leave, 2000);
    };
    // The name and the view come together; a slow network does not hold the app back.
    const late = setTimeout(start, 700);
    Promise.all([img.current?.decode(), pack.current?.decode()]).then(start, start);
    return () => {
      gone = true;
      clearTimeout(t);
      clearTimeout(late);
    };
  }, [leave]);
  useEffect(() => () => clearTimeout(end.current), []);

  return (
    <button type="button" aria-label="אל בורות המים, כניסה לאפליקציה" onClick={leave} className="sp z-overlay" data-phase={phase}>
      <span className="sp-view">
        <picture>
          <source media="(orientation: landscape)" srcSet="/brand/opening-wide.webp" />
          { }
          <img ref={img} src="/brand/opening-phone.webp" alt="" fetchPriority="high" draggable={false} />
        </picture>
        <picture className="sp-pack">
          <source media="(orientation: landscape)" srcSet="/brand/opening-wide-pack.webp" />
          <img ref={pack} src="/brand/opening-phone-pack.webp" alt="" fetchPriority="high" draggable={false} />
        </picture>
      </span>
      <span className="sp-name">אל בורות המים</span>
    </button>
  );
}
