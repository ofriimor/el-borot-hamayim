"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { formatKm } from "@/lib/geo";
import { scrub } from "@/lib/scrub";
import type { Heights } from "@/lib/types";

const H = 132;
const TOP = 26;
/** Room for the marker at both ends. */
const EDGE = 9;

const num = (v: number) => Math.round(v).toLocaleString("en-US");
const Metres = ({ v, className = "" }: { v: number; className?: string }) => (
  <>
    <span dir="ltr" className={`num ${className}`}>
      {num(v)}
    </span>{" "}
    מ׳
  </>
);

/**
 * The climb of a route in one picture: total up, total down, and the shape of the ground.
 * Start is on the right, like the text around it. Slide a finger along it to read the height at any point.
 * The same point moves on the map below. Once, when it first comes into view, the line draws itself from start to end.
 * Idea and segment boundaries: Rani Giterman (PR #1).
 */
export default function ElevationProfile({ h, km, title, officialGain }: { h: Heights; km: number | null; title: string; officialGain?: number | null }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(340);
  const [at, setAt] = useState<number | null>(null);
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(200, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => setAt(null), [h]);

  const n = h.p.length - 1;
  // How much of the line is drawn, 0 to 1.
  const [drawn, setDrawn] = useState(1);
  const touched = useRef(false);
  useEffect(() => {
    const el = box.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const step = (now: number) => {
          const x = Math.min(1, (now - t0) / 1500);
          const part = touched.current ? 1 : x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) ** 2;
          setDrawn(part);
          if (part < 1) {
            scrub(part);
            raf = requestAnimationFrame(step);
          } else if (!touched.current) scrub(null);
        };
        raf = requestAnimationFrame(step);
      },
      { threshold: 0.9 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      scrub(null);
    };
  }, []);
  useEffect(() => {
    if (touched.current) scrub(at == null ? null : at / n);
  }, [at, n]);

  const g = useMemo(() => {
    const p = h.p;
    // At least 120 m of vertical range, so a flat route looks flat.
    const lo = Math.min(...p),
      hi = Math.max(...p),
      pad = Math.max(0, (120 - (hi - lo)) / 2);
    const x = (i: number) => w - EDGE - (i / (p.length - 1)) * (w - 2 * EDGE);
    const y = (v: number) => TOP + (1 - (v - (lo - pad)) / (hi - lo + 2 * pad)) * (H - TOP - 14);
    const line = p.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("");
    return { x, y, line, area: `M${w} ${H}L${w} ${y(p[0]).toFixed(1)}${line.replace("M", "L")}L0 ${y(p[p.length - 1]).toFixed(1)}L0 ${H}Z`, top: p.indexOf(hi) };
  }, [h, w]);

  const i = at ?? (drawn < 1 ? Math.round(drawn * n) : g.top);
  const move = (clientX: number) => {
    const r = box.current!.getBoundingClientRect();
    touched.current = true;
    setAt(Math.round(Math.max(0, Math.min(1, (r.right - EDGE - clientX) / (r.width - 2 * EDGE))) * n));
  };
  const labelX = Math.max(44, Math.min(w - 44, g.x(i)));

  return (
    <section className="mt-8" aria-label={title}>
      <h2 className="text-[1.35rem] text-slate">{title}</h2>
      <div className="mt-3 overflow-hidden rounded-[26px] bg-slate text-cream">
        <dl className="flex items-end justify-between px-5 pt-5">
          <div>
            <dt className="text-[13px] text-cream/70">סך העלייה</dt>
            <dd className="mt-1 text-[14px] text-cream/80">
              <Metres v={officialGain ?? h.gain} className="text-[2rem] leading-none text-cream" />
            </dd>
          </div>
          {h.loss != null && (
            <div className="text-end">
              <dt className="text-[13px] text-cream/70">סך הירידה</dt>
              <dd className="mt-1 text-[14px] text-cream/80">
                <Metres v={h.loss} className="text-[1.25rem] leading-none text-cream" />
              </dd>
            </div>
          )}
        </dl>
        <div
          ref={box}
          className="relative mt-3 cursor-ew-resize select-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky"
          style={{ height: H, touchAction: "pan-y" }}
          role="slider"
          tabIndex={0}
          aria-label="גובה לאורך המסלול"
          aria-valuemin={0}
          aria-valuemax={n}
          aria-valuenow={i}
          aria-valuetext={`${num(h.p[i])} מטר${km ? `, אחרי ${formatKm((km * i) / n)} ק״מ` : ""}`}
          onPointerDown={(e) => move(e.clientX)}
          onPointerMove={(e) => (e.pointerType === "mouse" || e.buttons) && move(e.clientX)}
          onPointerLeave={() => setAt(null)}
          onKeyDown={(e) => {
            const d = e.key === "ArrowLeft" ? 1 : e.key === "ArrowRight" ? -1 : 0;
            if (!d) return;
            e.preventDefault();
            touched.current = true;
            setAt(Math.max(0, Math.min(n, i + d)));
          }}
        >
          <svg width={w} height={H} className="block" aria-hidden="true">
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#C6E3F1" stopOpacity=".55" />
                <stop offset="1" stopColor="#C6E3F1" stopOpacity=".08" />
              </linearGradient>
              <clipPath id={`${id}c`}>
                <rect x={drawn < 1 ? g.x(drawn * n) : 0} width={w} height={H} />
              </clipPath>
            </defs>
            <g clipPath={`url(#${id}c)`}>
            <path d={g.area} fill={`url(#${id})`} />
            <path d={`M${w} ${g.y(h.p[0]).toFixed(1)}${g.line.replace("M", "L")}L0 ${g.y(h.p[n]).toFixed(1)}`} fill="none" stroke="#C6E3F1" strokeWidth="2.5" strokeLinejoin="round" />
            </g>
            <line x1={g.x(i)} x2={g.x(i)} y1={g.y(h.p[i])} y2={H} stroke="#F4F0E6" strokeOpacity=".4" />
            <circle cx={g.x(i)} cy={g.y(h.p[i])} r="5.5" fill="#D34C5B" stroke="#F4F0E6" strokeWidth="2.5" />
          </svg>
          <div className="pointer-events-none absolute top-0 -translate-x-1/2 whitespace-nowrap text-[13px] font-semibold text-cream" style={{ left: labelX }}>
            <Metres v={h.p[i]} />
            {at != null && km ? <span className="text-cream/70"> · {formatKm((km * i) / n)} ק״מ</span> : null}
          </div>
        </div>
      </div>
    </section>
  );
}
