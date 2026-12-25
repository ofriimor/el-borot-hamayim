"use client";
import { useEffect, useState } from "react";
import type { Traits } from "./match";
import type { PlaceRow } from "./places";
import type { Nights } from "./plan";
import type { Forecast, Warnings } from "./weather";

export interface GuideData {
  traits: Traits;
  places: PlaceRow[];
  nights?: Nights;
}
let data: GuideData | null = null;
/** Forecast and warnings; null when they could not be had. */
let sky: { at: number; f: Forecast | null; w: Warnings | null } | null = null;
const FRESH = 10 * 60_000;

const get = <T,>(u: string) =>
  fetch(u, { signal: AbortSignal.timeout(20_000) })
    .then((r) => (r.ok ? (r.json() as Promise<T>) : null))
    .catch(() => null);

export function useGuideData() {
  const [d, setD] = useState(data);
  const [failed, setFailed] = useState(false);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (data) return;
    let alive = true;
    setFailed(false);
    get<GuideData>("/data/guide.json").then((x) => {
      if (x) data = x;
      if (!alive) return;
      setD(x);
      setFailed(!x);
    });
    return () => void (alive = false);
  }, [n]);
  return { d, failed, retry: () => setN((x) => x + 1) };
}

/** Kept for ten minutes, and only when both answers arrived. */
let coming: Promise<{ f: Forecast | null; w: Warnings | null }> | null = null;
export function getSky(): Promise<{ f: Forecast | null; w: Warnings | null }> {
  if (sky && Date.now() - sky.at < FRESH) return Promise.resolve(sky);
  return (coming ??= Promise.all([get<Forecast>("/api/weather"), get<Warnings>("/api/warnings")]).then(([f, w]) => {
    coming = null;
    if (f && w) sky = { at: Date.now(), f, w };
    return { f, w };
  }));
}
