"use client";
import { useEffect, useState } from "react";

/** Deep green: the fallback, and what every tone is mixed with so white text always reads on it. */
export const DEEP = "#253C40";
const cache = new Map<string, string>();
const pending = new Map<string, Promise<string>>();

function mix(a: [number, number, number], b: [number, number, number], t: number) {
  return a.map((v, i) => Math.round(v * (1 - t) + b[i] * t)) as [number, number, number];
}

/** Works out the tone ahead of time (on touch), so the page opens in its final colour. */
export function warmTone(src: string): Promise<string> {
  const hit = cache.get(src);
  if (hit) return Promise.resolve(hit);
  const going = pending.get(src);
  if (going) return going;
  const job = new Promise<string>((res) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onerror = () => res(DEEP);
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = c.height = 24;
        const ctx = c.getContext("2d", { willReadFrequently: true })!;
        ctx.drawImage(img, 0, 0, 24, 24);
        const d = ctx.getImageData(0, 12, 24, 12).data;
        const n = d.length / 4;
        let rgb: [number, number, number] = [0, 0, 0];
        for (let i = 0; i < d.length; i += 4) for (const k of [0, 1, 2]) rgb[k] += d[i + k] / n;
        // darken to ~30% luminance and lean on deep green
        const lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
        rgb = rgb.map((v) => v * Math.min(1, 0.34 / Math.max(0.05, lum))) as [number, number, number];
        rgb = mix(rgb, [37, 60, 64], 0.38);
        const hex = "#" + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
        cache.set(src, hex);
        res(hex);
      } catch {
        res(DEEP); // tainted canvas
      }
    };
    img.src = src;
  }).finally(() => pending.delete(src));
  pending.set(src, job);
  return job;
}

/**
 * The colour of a photo's lower part, pulled towards deep green and darkened, so a gradient can
 * melt the photo into the page in its own mood. Wikimedia serves CORS headers, so this runs in the browser.
 */
export function usePhotoTone(src: string | null | undefined): string {
  const [tone, setTone] = useState(() => (src && cache.get(src)) || DEEP);
  useEffect(() => {
    if (!src) return setTone(DEEP);
    let alive = true;
    warmTone(src).then((t) => alive && setTone(t));
    return () => {
      alive = false;
    };
  }, [src]);
  return tone;
}
