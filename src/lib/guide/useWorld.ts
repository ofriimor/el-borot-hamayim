"use client";
import { useEffect, useState } from "react";
import type { Traits } from "./match";
import type { PlaceRow } from "./places";
import type { Forecast, Warnings } from "./weather";

export interface GuideData {
  traits: Traits;
  places: PlaceRow[];
}
let data: GuideData | null = null;
/** Forecast and warnings: undefined while on their way, null when they could not be had. */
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

export function useSky() {
  const [s, setS] = useState(sky && Date.now() - sky.at < FRESH ? sky : null);
  useEffect(() => {
    if (sky && Date.now() - sky.at < FRESH) return;
    let alive = true;
    Promise.all([get<Forecast>("/api/weather"), get<Warnings>("/api/warnings")]).then(([f, w]) => {
      const next = { at: Date.now(), f, w };
      if (f && w) sky = next;
      if (alive) setS(next);
    });
    return () => void (alive = false);
  }, []);
  return s;
}
