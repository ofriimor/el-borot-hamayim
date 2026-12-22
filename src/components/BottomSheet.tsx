"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

export type Snap = "peek" | "half" | "full";

/**
 * Apple-Maps-style sheet. The whole sheet is the handle: below full height any vertical drag moves
 * the sheet; at full height the content scrolls, and pulling down from the top of the content takes the
 * sheet back down. Moves with transform only (no layout per frame), follows the finger 1:1, snaps by
 * position and flick velocity, and settles on an iOS-like curve.
 */
export default function BottomSheet({
  children,
  snap,
  onSnap,
  label,
  header,
  contentKey,
  peek = 74,
  tall = false,
}: {
  children: React.ReactNode;
  snap: Snap;
  onSnap: (s: Snap) => void;
  label: string;
  header?: React.ReactNode;
  contentKey?: string;
  /** Height when collapsed. */
  peek?: number;
  /** Let the full state reach almost to the top (a selected route), instead of stopping under the search bar. */
  tall?: boolean;
}) {
  const [avail, setAvail] = useState(700);
  const [drag, setDrag] = useState<number | null>(null);
  const sheet = useRef<HTMLElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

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

  // The sheet element keeps one size; only its transform changes, so opening a route never re-lays it out.
  const box = Math.max(300, avail - 70);
  const full = tall ? box : box - 10;
  const heights: Record<Snap, number> = { peek, half: Math.round(avail * (tall ? 0.7 : 0.6)), full };
  const h = drag ?? heights[snap];

  // Keep the latest values for the native listeners.
  const live = useRef({ snap, heights, onSnap });
  live.current = { snap, heights, onSnap };

  // Leaving full height: bring the content back to its top so the photo/title is what you see.
  useLayoutEffect(() => {
    if (snap !== "full") scroller.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [snap]);

  useEffect(() => {
    const el = sheet.current;
    if (!el) return;
    let g: { y0: number; h0: number; mode: "?" | "sheet" | "scroll"; hist: { y: number; t: number }[] } | null = null;

    const start = (y: number) => {
      const { snap, heights } = live.current;
      g = { y0: y, h0: heights[snap], mode: "?", hist: [{ y, t: performance.now() }] };
    };
    const moveTo = (y: number, prevent: () => void) => {
      if (!g) return;
      const dy = y - g.y0;
      if (g.mode === "?") {
        if (Math.abs(dy) < 6) return;
        const atTop = (scroller.current?.scrollTop ?? 0) <= 0;
        g.mode = live.current.snap !== "full" || (atTop && dy > 0) ? "sheet" : "scroll";
        g.y0 = y; // start from here so the sheet doesn't jump by the threshold
      }
      if (g.mode !== "sheet") return;
      prevent();
      const { heights } = live.current;
      const raw = g.h0 - (y - g.y0);
      const lo = heights.peek,
        hi = heights.full;
      setDrag(raw < lo ? lo - (lo - raw) * 0.25 : raw > hi ? hi + (raw - hi) * 0.25 : raw);
      g.hist.push({ y, t: performance.now() });
      if (g.hist.length > 6) g.hist.shift();
    };
    const end = () => {
      const s = g;
      g = null;
      if (!s || s.mode !== "sheet") return;
      const { snap, heights, onSnap } = live.current;
      const a = s.hist[0],
        b = s.hist[s.hist.length - 1];
      const vel = (a.y - b.y) / Math.max(16, b.t - a.t); // px/ms, + = upward
      const cur = s.h0 - (b.y - s.y0);
      setDrag(null);
      const order: Snap[] = ["peek", "half", "full"];
      if (Math.abs(vel) > 0.45) {
        // a flick: go one stop in its direction (two if it's fast and starts from an end)
        const i = order.indexOf(snap);
        const step = Math.abs(vel) > 1.6 ? 2 : 1;
        return onSnap(order[Math.min(2, Math.max(0, i + (vel > 0 ? step : -step)))]);
      }
      onSnap(order.reduce((p, q) => (Math.abs(heights[q] - cur) < Math.abs(heights[p] - cur) ? q : p)));
    };

    const ts = (e: TouchEvent) => e.touches.length === 1 && start(e.touches[0].clientY);
    const tm = (e: TouchEvent) => moveTo(e.touches[0].clientY, () => e.cancelable && e.preventDefault());
    const te = () => end();
    // Mouse (desktop browsers in a phone-sized window)
    let mouse = false;
    const md = (e: MouseEvent) => {
      if (e.button) return;
      mouse = true;
      start(e.clientY);
    };
    const mm = (e: MouseEvent) => mouse && moveTo(e.clientY, () => e.preventDefault());
    const mu = () => {
      if (!mouse) return;
      mouse = false;
      end();
    };
    el.addEventListener("touchstart", ts, { passive: true });
    el.addEventListener("touchmove", tm, { passive: false });
    el.addEventListener("touchend", te);
    el.addEventListener("touchcancel", te);
    el.addEventListener("mousedown", md);
    window.addEventListener("mousemove", mm);
    window.addEventListener("mouseup", mu);
    return () => {
      el.removeEventListener("touchstart", ts);
      el.removeEventListener("touchmove", tm);
      el.removeEventListener("touchend", te);
      el.removeEventListener("touchcancel", te);
      el.removeEventListener("mousedown", md);
      window.removeEventListener("mousemove", mm);
      window.removeEventListener("mouseup", mu);
    };
  }, []);

  // Swallow the click that ends a drag so a drag never also presses a button underneath.
  const dragged = useRef(false);
  useEffect(() => {
    if (drag != null) dragged.current = true;
  }, [drag]);

  return (
    <>
    {/* The sheet's own colour continues under the floating bar, so the map doesn't show in the gap between them.
        Slightly translucent on purpose: a fully opaque strip makes Chromium cull part of the map canvas. */}
    <div aria-hidden="true" className="lg:hidden pointer-events-none fixed inset-x-2 bottom-0 z-sheet sm:inset-x-[calc(50%-15.5rem)] bg-[rgba(250,247,240,.96)]" style={{ height: "calc(var(--nav-total) + 1px)" }} />
    <div className="lg:hidden pointer-events-none fixed inset-x-0 top-0 z-sheet overflow-hidden" style={{ bottom: "var(--nav-total)" }}>
      <section
        ref={sheet}
        aria-label={label}
        className="pointer-events-auto absolute inset-x-2 bottom-0 flex sm:inset-x-[calc(50%-15.5rem)] flex-col overflow-hidden rounded-[30px] glass-sheet select-none"
        style={{
          height: box,
          transform: `translate3d(0, ${Math.round(box - h)}px, 0)`,
          transition: drag == null ? "transform .52s cubic-bezier(.32,.72,0,1)" : "none",
          willChange: "transform",
        }}
        onClickCapture={(e) => {
          if (dragged.current) {
            dragged.current = false;
            e.stopPropagation();
            e.preventDefault();
          }
        }}
        onPointerDown={() => (dragged.current = false)}
      >
        <button
          type="button"
          className="absolute inset-x-0 top-0 z-[3] mx-auto grid h-6 w-24 place-items-center"
          aria-label={`${label} — ${snap === "peek" ? "הרחבה" : "כיווץ"}`}
          aria-expanded={snap !== "peek"}
          onClick={() => onSnap(snap === "peek" ? "half" : snap === "half" ? "full" : "half")}
        >
          <span className={`h-[5px] w-10 rounded-full ${tall ? "bg-white/75 shadow-[0_1px_4px_rgba(0,0,0,.25)]" : "bg-slate/25"}`} />
        </button>
        <div
          ref={scroller}
          key={contentKey}
          className={`flex-1 min-h-0 overscroll-contain pt-5 ${snap === "full" && drag == null ? "overflow-y-auto" : "overflow-y-hidden"}`}
        >
          {header}
          <div className={`transition-opacity duration-300 ${snap === "peek" && drag == null && !tall ? "opacity-0 pointer-events-none" : ""}`}>{children}</div>
        </div>
      </section>
    </div>
    </>
  );
}
