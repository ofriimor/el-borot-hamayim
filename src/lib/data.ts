"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getGeo, useGeoVersion } from "./geometry";
import { MARKS } from "./marks";
import type { Activity, LocalRoute, Region, Segment, Trail, TrailData } from "./types";
import { buildLedger, type RewardTx, type SegmentIndexEntry, segmentKm } from "./rewards";

let cache: TrailData | null = null;
let inflight: Promise<TrailData> | null = null;

export function loadTrails(): Promise<TrailData> {
  if (cache) return Promise.resolve(cache);
  if (!inflight) {
    inflight = fetch("/data/trails.json")
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<TrailData>;
      })
      .then((d) => (cache = d))
      .finally(() => (inflight = null));
  }
  return inflight;
}

export function localToTrail(l: LocalRoute): Trail {
  const g = getGeo(l.id);
  const km = l.km ?? g?.km ?? null;
  const multiDay = (km ?? 0) > 30;
  // The marking shown on small cards: the one you follow for most of the way.
  const main = l.fl?.filter(([m]) => m).sort((a, b) => b[1] - a[1])[0]?.[0];
  const marking = main ? { s: MARKS[main].s, he: MARKS[main].he } : l.mk ?? null;
  return {
    id: `osm-${l.id}`,
    nameHe: l.n,
    nameEn: null,
    kind: multiDay ? "regional" : "local",
    curated: false,
    region: l.reg ?? null,
    official: { distanceKm: null, circular: !!l.rt, difficulty: l.df ?? null, seasons: l.se ?? null, start: l.st?.replace(/"/g, "״") ?? null },
    sources: [],
    safety: l.sf ?? null,
    border: l.bd,
    osm: { id: l.id, name: l.n, network: "lwn" },
    computedKm: km,
    bbox: g?.bbox ?? l.bbox ?? null,
    lines: g?.lines ?? [],
    segmentsNote: null,
    segments: [
      {
        id: `osm-${l.id}-1`,
        n: 1,
        nameHe: "המסלול כולו",
        difficulty: null,
        difficultyNote: null,
        officialKm: null,
        computedKm: km,
        lines: g?.lines ?? [],
        bbox: g?.bbox ?? l.bbox ?? null,
        geometrySource: g ? "osm-relation" : null,
        kmQuality: km != null ? "geometry" : undefined,
      },
    ],
    verifiedAt: "",
    start: l.sk ? l.c : null,
    startKind: l.sk ?? null,
    end: l.rt ? null : l.e ?? null,
    description: l.d ?? null,
    center: l.c,
    photo: l.photo ?? null,
    lazy: true,
    marking,
    multiDay,
    alt: l.alt ?? [],
    gainEstimate: l.gain ?? null,
    hgt: l.hgt ?? null,
    shape: l.shape ?? null,
    aliases: (l.dup ?? []).map((d) => `osm-${d}-1`),
    flow: l.fl ?? null,
    variants: l.var ?? [],
    dogs: l.dog === 1,
  };
}

/** All trails: long-distance/regional with full geometry, plus every marked local route. */
export function useTrailData() {
  const [data, setData] = useState<TrailData | null>(cache);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => (setError(null), setAttempt((n) => n + 1)), []);
  const geoVersion = useGeoVersion();
  // Back online: try again by itself.
  useEffect(() => {
    if (!error) return;
    addEventListener("online", retry);
    return () => removeEventListener("online", retry);
  }, [error, retry]);
  useEffect(() => {
    if (cache) return setData(cache);
    let alive = true;
    loadTrails()
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(String(e?.message || e)));
    return () => {
      alive = false;
    };
  }, [attempt]);
  const merged = useMemo<TrailData | null>(() => {
    if (!data) return null;
    // A divided trail keeps its line in its segments.
    const main = data.trails.map((t) => {
      const lines = t.lines.length ? t.lines : t.segments.flatMap((s) => s.lines);
      return { ...t, lines, start: t.start ?? lines[0]?.[0] ?? null };
    });
    return { ...data, trails: [...main, ...(data.local ?? []).map(localToTrail)] };
    // geoVersion re-merges when a route's line finishes loading
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, geoVersion]);
  return { data: merged, error, loading: !data && !error, retry };
}

/** The undivided trail as one segment, for hikes recorded before it was divided. */
function wholeOf(t: Trail): Segment {
  const km = t.official.distanceKm ?? t.computedKm;
  return { id: t.wholeId!, n: 0, nameHe: "השביל כולו", difficulty: t.official.difficulty ?? null, difficultyNote: null, officialKm: t.official.distanceKm, computedKm: km, lines: t.lines, bbox: t.bbox, geometrySource: "osm-relation", kmQuality: "geometry", hgt: t.hgt ?? null };
}

export function buildIndex(trails: Trail[]): Map<string, SegmentIndexEntry> {
  const m = new Map<string, SegmentIndexEntry>();
  for (const t of trails) {
    for (const s of t.segments) m.set(s.id, { seg: s, trail: t });
    // merged duplicate records keep pointing at the surviving route
    if (t.segments.length === 1) for (const a of t.aliases ?? []) if (!m.has(a)) m.set(a, { seg: t.segments[0], trail: t });
    if (t.wholeId) m.set(t.wholeId, { seg: wholeOf(t), trail: t, all: t.segments });
  }
  return m;
}

export { REGION_NAMES as REGION_LABEL } from "./regions";

/** The region a segment lies in. A country-long trail has none of its own, but each of its segments does. */
export function segmentRegion(s: Segment, t: Trail): Region | null {
  const r = s.region && s.region !== "national" ? s.region : t.region;
  return r && r !== "national" ? r : null;
}

export interface Progress {
  ledger: RewardTx[];
  totalPoints: number;
  completedSegments: Set<string>;
  firstCompletion: Map<string, RewardTx>;
  byTrail: Map<string, { done: number; total: number; km: number; totalKm: number }>;
  completedTrails: Trail[];
  completedKm: number;
  regionsVisited: Set<Region>;
}

export function computeProgress(trails: Trail[], activities: Activity[]): Progress {
  const index = buildIndex(trails);
  const ledger = buildLedger(activities, index);
  const completedSegments = new Set(ledger.map((t) => t.segmentId));
  const firstCompletion = new Map(ledger.map((t) => [t.segmentId, t]));
  const byTrail = new Map<string, { done: number; total: number; km: number; totalKm: number }>();
  const regionsVisited = new Set<Region>();
  let completedKm = 0;
  for (const t of trails) {
    let done = 0,
      km = 0,
      totalKm = 0;
    for (const s of t.segments) {
      const k = segmentKm(s, t) ?? 0;
      totalKm += k;
      if (completedSegments.has(s.id)) {
        done++;
        km += k;
        const r = segmentRegion(s, t);
        if (r) regionsVisited.add(r);
      }
    }
    completedKm += km;
    byTrail.set(t.id, { done, total: t.segments.length, km, totalKm });
  }
  const completedTrails = trails.filter((t) => {
    const p = byTrail.get(t.id)!;
    return p.total > 0 && p.done === p.total;
  });
  return {
    ledger,
    totalPoints: ledger.reduce((a, t) => a + t.points, 0),
    completedSegments,
    firstCompletion,
    byTrail,
    completedTrails,
    completedKm,
    regionsVisited,
  };
}

export function useProgress(trails: Trail[] | undefined, activities: Activity[]) {
  return useMemo(() => computeProgress(trails ?? [], activities), [trails, activities]);
}
