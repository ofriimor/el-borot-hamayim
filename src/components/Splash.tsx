"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { playPool, type Pool, type PoolSize } from "@/lib/pool";

/** The pack and the name, drawn once as a picture for the water to bend. */
async function drawLabel(w: number, h: number, dpr: number) {
  const pack = new Image();
  pack.src = "/brand/pack-512.png";
  await Promise.all([pack.decode(), document.fonts.load("800 40px Borot", "אל בורות המים")]);
  const font = Math.min(w * 0.135, h * 0.13, 84);
  const art = font * 1.75;
  const box = { w: Math.min(w, font * 7), h: art + font * 2.75 };
  const c = document.createElement("canvas");
  c.width = Math.round(box.w * dpr);
  c.height = Math.round(box.h * dpr);
  const g = c.getContext("2d")!;
  g.scale(dpr, dpr);
  g.imageSmoothingQuality = "high";
  // They lie a little above the floor of the pool.
  g.shadowColor = "rgba(12, 32, 38, .5)";
  g.shadowBlur = font * 0.2 * dpr;
  g.shadowOffsetY = font * 0.13 * dpr;
  g.drawImage(pack, (box.w - art) / 2, font * 0.1, art, art);
  g.font = `800 ${font}px Borot`;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.direction = "rtl";
  g.fillStyle = "#F4F0E6";
  g.fillText("אל בורות", box.w / 2, art + font * 1.15);
  g.fillText("המים", box.w / 2, art + font * 2.15);
  const size: PoolSize = { w, h, dpr, label: { x: w / 2, y: h * 0.47, w: box.w, h: box.h } };
  return { c, size };
}

/**
 * Launch screen: a drop falls, its ripple turns the sky into a pool with the name in it, and a second ripple opens the
 * pool into the app (lib/pool.ts). About 2.9 s, once per session. A tap opens the water under the finger.
 * Where the water cannot run, or less motion is asked for, the same picture simply appears and fades.
 */
export default function Splash({ onDone }: { onDone: () => void }) {
  const host = useRef<HTMLSpanElement>(null);
  const openAt = useRef<((x: number, y: number) => void) | null>(null);
  const [phase, setPhase] = useState<"wait" | "water" | "open" | "plain" | "fade">("wait");

  useEffect(() => {
    let gone = false;
    let pool: Pool | null = null;
    let worker: Worker | null = null;
    let ready = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const plain = () => {
      if (gone || ready) return;
      ready = true;
      worker?.terminate();
      pool?.stop();
      host.current?.replaceChildren(); // no half-drawn water behind the picture
      const fade = () => {
        setPhase("fade");
        timers.push(setTimeout(onDone, 360));
      };
      openAt.current = fade;
      setPhase("plain");
      timers.push(setTimeout(fade, 1100));
    };
    const on = (e: string) => {
      if (gone) return;
      if (e === "ready" && !ready) {
        ready = true;
        setPhase("water");
        timers.push(setTimeout(onDone, 7000)); // never stay behind it, whatever happens
      } else if (e === "open") setPhase("open");
      else if (e === "done") onDone();
      else if (e === "failed") plain();
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) plain();
    else {
      timers.push(setTimeout(plain, 1500));
      void (async () => {
        try {
          const el = host.current!;
          const apart = "transferControlToOffscreen" in HTMLCanvasElement.prototype && typeof createImageBitmap === "function";
          if (apart) worker = new Worker(new URL("../workers/pool.ts", import.meta.url)); // loads while the name is drawn
          const { c, size } = await drawLabel(el.clientWidth, el.clientHeight, Math.min(window.devicePixelRatio || 1, 2));
          if (gone || ready) return;
          const canvas = document.createElement("canvas");
          el.append(canvas);
          if (worker) {
            const label = await createImageBitmap(c, { premultiplyAlpha: "premultiply" });
            if (gone || ready) return;
            worker.onmessage = (e: MessageEvent<string>) => on(e.data);
            worker.onerror = plain;
            const off = canvas.transferControlToOffscreen();
            worker.postMessage({ canvas: off, size, label }, [off, label]);
            openAt.current = (x, y) => worker?.postMessage({ open: { x, y } });
          } else {
            pool = playPool(canvas, size, c, on);
            if (!pool) return plain();
            openAt.current = pool.open;
          }
        } catch {
          plain();
        }
      })();
    }
    const el = host.current;
    return () => {
      gone = true;
      timers.forEach(clearTimeout);
      pool?.stop();
      worker?.terminate();
      el?.replaceChildren();
    };
  }, [onDone]);

  const tap = useCallback((e: React.MouseEvent) => {
    const key = e.detail === 0;
    openAt.current?.(key ? innerWidth / 2 : e.clientX, key ? innerHeight * 0.47 : e.clientY);
  }, []);

  return (
    <button type="button" aria-label="אל בורות המים, כניסה לאפליקציה" onClick={tap} className="sp z-overlay" data-phase={phase}>
      <span ref={host} className="sp-water" />
      {(phase === "plain" || phase === "fade") && (
        <span className="sp-plain">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/pack-512.png" alt="" width={110} height={110} />
          <span>אל בורות</span>
          <span>המים</span>
        </span>
      )}
    </button>
  );
}
