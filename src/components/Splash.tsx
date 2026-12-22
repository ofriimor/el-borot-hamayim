"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Launch screen, a one-line story: the hills rise, a path is drawn down them and the pack walks it to the water
 * hole. The water ripples, opens, and the app is inside. About 2.9 s, once per session; tap to skip.
 * The scene is drawn once at 1600 × 900 and stands on the bottom edge, so the water is at a known place on every screen.
 */
export default function Splash({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const end = useRef<ReturnType<typeof setTimeout>>(undefined);
  const leave = useCallback(() => {
    if (end.current) return;
    setOpen(true);
    end.current = setTimeout(onDone, 760);
  }, [onDone]);
  useEffect(() => {
    const t = setTimeout(leave, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 700 : 2150);
    return () => clearTimeout(t);
  }, [leave]);
  useEffect(() => () => clearTimeout(end.current), []);

  return (
    <button type="button" aria-label="אל בורות המים, כניסה לאפליקציה" onClick={leave} className={`sp z-overlay ${open ? "sp-open" : ""}`}>
      <span className="sp-scene">
        <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
          <circle className="sp-sun" cx="690" cy="470" r="62" fill="#F4F0E6" />
          <g className="sp-hill" style={{ animationDelay: "0s" }}>
            <path d="M0 520C180 440 340 500 520 470S760 420 900 455 1180 500 1330 440 1520 450 1600 480V960H0Z" fill="#A9C9CB" />
          </g>
          <g className="sp-hill" style={{ animationDelay: ".06s" }}>
            <path d="M0 540C160 560 330 500 500 520S720 545 860 500 1090 470 1240 520 1480 560 1600 520V960H0Z" fill="#A3B596" />
          </g>
          <g className="sp-hill" style={{ animationDelay: ".12s" }}>
            <path d="M0 610C200 560 420 600 610 580S800 535 920 536 1200 590 1340 570 1530 590 1600 600V960H0Z" fill="#7E906A" />
            <path d="M0 780C240 730 420 700 600 720S980 760 1130 720 1450 720 1600 760V960H0Z" fill="#6F825C" />
            {/* The mark that says you are on the right way. */}
            <g transform="translate(925 640)">
              <path d="M-17 26V-6Q-17-18 0-18T17-6V26Z" fill="#F4F0E6" />
              <path d="M-17 3H17V14H-17Z" fill="#D34C5B" />
            </g>
            <ellipse cx="800" cy="772" rx="104" ry="35" fill="#F4F0E6" />
            <ellipse cx="800" cy="769" rx="86" ry="25" fill="#2C626F" />
            <path d="M728 760Q800 738 872 760Q800 750 728 760Z" fill="#8FC3D8" opacity=".55" />
            <path className="sp-path" pathLength={1} d="M905 540C880 575 730 575 735 615S890 650 880 690 800 715 800 742" fill="none" stroke="#F4F0E6" strokeWidth="8" strokeLinecap="round" />
          </g>
          <g className="sp-walk">
            <ellipse cx="0" cy="0" rx="40" ry="7" fill="#253C40" opacity=".22" />
            <image href="/brand/pack-512.png" x="-66" y="-128" width="132" height="132" />
          </g>
          <g fill="none" stroke="#F4F0E6">
            <ellipse className="sp-ring" cx="800" cy="769" rx="86" ry="25" strokeWidth="5" />
            <ellipse className="sp-ring" cx="800" cy="769" rx="86" ry="25" strokeWidth="4" style={{ animationDelay: "2s" }} />
          </g>
        </svg>
        <span className="sp-name">
          <span>
            <i>אל בורות</i>
          </span>
          <span>
            <i>המים</i>
          </span>
        </span>
      </span>
      <span className="sp-wave" aria-hidden="true" />
      <span className="sp-wave sp-wave-2" aria-hidden="true" />
    </button>
  );
}
