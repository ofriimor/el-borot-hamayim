"use client";
import { useEffect, useRef, useState } from "react";

export type Snap = "peek" | "half" | "full";

/**
 * Native-feeling map sheet. It docks on top of the bottom navigation (never underneath it),
 * rests at three heights, follows the finger, snaps by position and flick velocity, and
 * settles with a soft spring. Content scrolls inside; the header is the drag handle.
 */
export default function BottomSheet({
  children,
  snap,
  onSnap,
  label,
  header,
  contentKey,
}: {
  children: React.ReactNode;
  snap: Snap;
  onSnap: (s: Snap) => void;
  label: string;
  header?: React.ReactNode;
  contentKey?: string;
}) {
  const [avail, setAvail] = useState(700);
  const [drag, setDrag] = useState<number | null>(null);
  const g = useRef<{ y: number; h: number; t: number; lastY: number; lastT: number } | null>(null);

  useEffect(() => {
    // Available height = viewport above the navigation bar (measured, so it follows iOS browser chrome).
    const measure = () => {
      const nav = document.querySelector<HTMLElement>("nav[aria-label='ניווט ראשי']");
      const vv = window.visualViewport?.height ?? window.innerHeight;
      const navTop = nav ? nav.getBoundingClientRect().top : vv - 86;
      setAvail(Math.round(navTop - 10));
    };
    measure();
    window.visualViewport?.addEventListener("resize", measure);
    window.addEventListener("resize", measure);
    return () => {
      window.visualViewport?.removeEventListener("resize", measure);
      window.removeEventListener("resize", measure);
    };
  }, []);

  const heights: Record<Snap, number> = { peek: 74, half: Math.round(avail * 0.6), full: Math.max(300, avail - 80) };
  const h = drag ?? heights[snap];

  function down(e: React.PointerEvent) {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const now = performance.now();
    g.current = { y: e.clientY, h: heights[snap], t: now, lastY: e.clientY, lastT: now };
    setDrag(heights[snap]);
  }
  function move(e: React.PointerEvent) {
    const s = g.current;
    if (!s) return;
    const raw = s.h + (s.y - e.clientY);
    // rubber-band past the ends
    const lo = heights.peek,
      hi = heights.full;
    const v = raw < lo ? lo - (lo - raw) * 0.3 : raw > hi ? hi + (raw - hi) * 0.3 : raw;
    s.lastY = e.clientY;
    s.lastT = performance.now();
    setDrag(v);
  }
  function up(e: React.PointerEvent) {
    const s = g.current;
    g.current = null;
    if (!s || drag == null) return setDrag(null);
    const moved = Math.abs(drag - s.h);
    const dt = Math.max(1, performance.now() - s.lastT);
    const vel = (s.lastY - e.clientY) / dt; // px/ms, positive = upward flick (recent)
    const total = (s.y - e.clientY) / Math.max(1, performance.now() - s.t);
    setDrag(null);
    if (moved < 6) return onSnap(snap === "peek" ? "half" : snap === "half" ? "full" : "half");
    const order: Snap[] = ["peek", "half", "full"];
    const i = order.indexOf(snap);
    if (Math.abs(total) > 0.6 || Math.abs(vel) > 0.6) return onSnap(order[Math.min(2, Math.max(0, i + (total > 0 ? 1 : -1)))]);
    onSnap(order.reduce((a, b) => (Math.abs(heights[b] - drag) < Math.abs(heights[a] - drag) ? b : a)));
  }

  return (
    <section
      aria-label={label}
      className="lg:hidden fixed inset-x-2 z-sheet flex flex-col overflow-hidden rounded-[30px] glass-sheet"
      style={{
        bottom: "var(--nav-total)",
        height: h,
        transition: drag == null ? "height .5s cubic-bezier(.32,1.18,.5,1)" : undefined,
      }}
    >
      <div
        className="shrink-0 touch-none cursor-grab select-none"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        role="button"
        tabIndex={0}
        aria-label={`${label} — שינוי גובה`}
        aria-expanded={snap !== "peek"}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp") onSnap(snap === "peek" ? "half" : "full");
          if (e.key === "ArrowDown") onSnap(snap === "full" ? "half" : "peek");
          if (e.key === "Enter" || e.key === " ") onSnap(snap === "peek" ? "half" : "peek");
        }}
      >
        <div className="h-5 grid place-items-center">
          <span className="h-[5px] w-10 rounded-full bg-slate/25" />
        </div>
        {header}
      </div>
      <div key={contentKey} className={`flex-1 min-h-0 overflow-y-auto overscroll-contain transition-opacity duration-200 ${snap === "peek" && drag == null ? "opacity-0 pointer-events-none" : ""}`}>
        {children}
      </div>
    </section>
  );
}
