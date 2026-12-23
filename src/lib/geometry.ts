"use client";
import { useSyncExternalStore } from "react";
import type { BBox, Line } from "./types";

/**
 * The line of a day route, loaded when it is opened. Lines come only from this site's own checked files,
 * never live from the open map, so what you see is always what was reviewed. The service worker keeps them offline.
 */
export interface Geo {
  lines: Line[];
  km: number;
  bbox: BBox;
}

const cache = new Map<string, Geo>();
const inflight = new Map<string, Promise<Geo | null>>();
const listeners = new Set<() => void>();
let version = 0;

if (typeof window !== "undefined")
  try {
    // Older versions kept lines fetched live from the open map; drop them.
    localStorage.removeItem("ebh:geo:v1");
    localStorage.removeItem("ebh:geo-km:v1");
  } catch {
    /* storage blocked */
  }

export const getGeo = (id: string | number): Geo | undefined => cache.get(String(id));

export function useGeoVersion(): number {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
    () => 0,
  );
}

/** On a first visit the line arrives before the service worker is in charge, so ask it to keep this one too. */
function keepOffline(id: string) {
  if (!("serviceWorker" in navigator) || navigator.serviceWorker.controller) return;
  navigator.serviceWorker.ready.then((r) => r.active?.postMessage({ keep: [`${location.origin}/data/geo/${encodeURIComponent(id)}.json`] })).catch(() => {});
}

export function loadGeometry(rawId: string | number): Promise<Geo | null> {
  const id = String(rawId);
  const hit = cache.get(id);
  if (hit) return Promise.resolve(hit);
  let p = inflight.get(id);
  if (!p) {
    p = fetch(`/data/geo/${encodeURIComponent(id)}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<Geo>) : null))
      .then((g) => {
        if (!g?.lines?.length) return null;
        cache.set(id, g);
        keepOffline(id);
        version++;
        listeners.forEach((l) => l());
        return g;
      })
      .catch(() => null)
      .finally(() => inflight.delete(id));
    inflight.set(id, p);
  }
  return p;
}
