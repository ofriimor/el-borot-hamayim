"use client";
import "leaflet/dist/leaflet.css";
import type * as L from "leaflet";
import { useEffect, useMemo, useRef, useState } from "react";
import { lineFeatures, pointFeatures, SELECTED_COLOUR, STATUS_COLOUR, type Status } from "@/lib/mapFeatures";
import { onScrub } from "@/lib/scrub";
import { MapCredit } from "./Credit";
import type { BBox, Trail } from "@/lib/types";
import { pointAt, routeOf } from "@/lib/walk";
import type { MapSelection } from "./TrailMap";

/**
 * Interactive map that needs no WebGL: raster tiles + canvas vectors (Leaflet).
 * Used when the device can't run the vector map, so the map is never an empty box.
 */
export default function FallbackMap({
  trails,
  completed,
  selection,
  onSelect,
  onViewChange,
  focus,
  onlyMine = false,
  showPoints = true,
  pointsOnly = false,
  onRetry,
  reason,
  endpoints,
}: {
  trails: Trail[];
  completed: Set<string>;
  selection?: MapSelection;
  onSelect?: (s: MapSelection) => void;
  onViewChange?: (b: BBox) => void;
  focus?: BBox | null;
  onlyMine?: boolean;
  showPoints?: boolean;
  pointsOnly?: boolean;
  onRetry?: () => void;
  reason?: string | null;
  endpoints?: { start?: [number, number] | null; end?: [number, number] | null } | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const libRef = useRef<typeof L | null>(null);
  const [ready, setReady] = useState(false);
  const cb = useRef({ onSelect, onViewChange });
  cb.current = { onSelect, onViewChange };

  const picked = selection?.trailId ?? null;
  const lines = useMemo(() => lineFeatures(pointsOnly ? trails.filter((t) => t.id === picked) : trails, completed, onlyMine), [trails, completed, onlyMine, pointsOnly, picked]);
  const points = useMemo(() => (showPoints ? pointFeatures(trails, completed, onlyMine) : null), [trails, completed, onlyMine, showPoints]);

  useEffect(() => {
    let disposed = false;
    (async () => {
      const Lmod = (await import("leaflet")).default;
      if (disposed || !ref.current) return;
      libRef.current = Lmod;
      const map = Lmod.map(ref.current, { zoomControl: false, attributionControl: false, preferCanvas: false, maxBounds: [[28.5, 32.5], [34.5, 37.5]] });
      // Keyless OpenStreetMap raster tiles, only for devices that cannot run the vector map.
      Lmod.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
      }).addTo(map);
      const b = focus ?? [34.25, 29.45, 35.9, 33.35];
      map.fitBounds([[b[1], b[0]], [b[3], b[2]]], { padding: [30, 30] });
      map.on("moveend", () => {
        const bb = map.getBounds();
        cb.current.onViewChange?.([bb.getWest(), bb.getSouth(), bb.getEast(), bb.getNorth()]);
      });
      map.on("click", () => cb.current.onSelect?.({ trailId: null, segmentId: null }));
      layerRef.current = Lmod.layerGroup().addTo(map);
      mapRef.current = map;
      setReady(true);
      const bb = map.getBounds();
      cb.current.onViewChange?.([bb.getWest(), bb.getSouth(), bb.getEast(), bb.getNorth()]);
    })();
    return () => {
      disposed = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // draw
  useEffect(() => {
    const Lmod = libRef.current,
      group = layerRef.current;
    if (!ready || !Lmod || !group) return;
    group.clearLayers();
    for (const f of lines.features) {
      const p = f.properties as { trailId: string; segId: string; c: string };
      const dim = !!selection?.segmentId && lines.features.length > 1 && p.segId !== selection.segmentId;
      const coords = (f.geometry as GeoJSON.MultiLineString).coordinates.map((l) => l.map(([x, y]) => [y, x] as [number, number]));
      Lmod.polyline(coords, { color: "#fff", weight: 8, opacity: dim ? 0.3 : 0.95, interactive: false }).addTo(group);
      const line = Lmod.polyline(coords, { color: p.c, weight: 4.5, opacity: dim ? 0.3 : 1 });
      line.on("click", (e) => {
        Lmod.DomEvent.stopPropagation(e);
        cb.current.onSelect?.({ trailId: p.trailId, segmentId: p.segId || null });
      });
      line.addTo(group);
    }
    for (const f of [...(points?.features ?? [])].sort((a, b) => Number(a.properties!.status === "done") - Number(b.properties!.status === "done"))) {
      const p = f.properties as { trailId: string; segId: string; status: Status; major: number };
      const [x, y] = (f.geometry as GeoJSON.Point).coordinates;
      const m = Lmod.circleMarker([y, x], {
        radius: (p.major ? 7 : 5.5) + (p.status === "done" ? 1.5 : 0),
        color: "#fff",
        weight: 2.5,
        fillColor: STATUS_COLOUR[p.status],
        fillOpacity: 1,
      });
      m.on("click", (e) => {
        Lmod.DomEvent.stopPropagation(e);
        cb.current.onSelect?.({ trailId: p.trailId, segmentId: p.segId || null });
      });
      m.addTo(group);
    }
    for (const [k, p] of [["start", endpoints?.start], ["end", endpoints?.end]] as const) {
      if (!p) continue;
      Lmod.circleMarker([p[1], p[0]], { radius: 7, color: SELECTED_COLOUR, weight: 3, fillColor: k === "end" ? SELECTED_COLOUR : "#FFFFFF", fillOpacity: 1 })
        .bindTooltip(k === "end" ? "סיום" : endpoints?.end ? "התחלה" : "התחלה וסיום", { permanent: true, direction: "bottom", className: "ebh-tip" })
        .addTo(group);
    }
  }, [lines, points, selection, ready, endpoints]);

  useEffect(() => {
    const Lmod = libRef.current,
      map = mapRef.current;
    const route = ready && trails.length === 1 ? routeOf(trails[0], false, 0) : null;
    if (!Lmod || !map || !route) return;
    const dot = Lmod.circleMarker([0, 0], { radius: 9, color: "#fff", weight: 3.5, fillColor: "#D34C5B", fillOpacity: 1, interactive: false });
    const off = onScrub((part) => {
      if (part == null) return void dot.remove();
      const [x, y] = pointAt(route, part * route.km);
      dot.setLatLng([y, x]).addTo(map).bringToFront();
    });
    return () => {
      off();
      dot.remove();
    };
  }, [trails, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !focus) return;
    if (focus[0] === focus[2]) map.flyTo([focus[1], focus[0]], Math.max(map.getZoom(), 13), { duration: 0.6 });
    else map.flyToBounds([[focus[1], focus[0]], [focus[3], focus[2]]], { padding: [40, 40], maxZoom: 14, duration: 0.6 });
  }, [focus, ready]);

  return (
    // isolate: keeps Leaflet's own z-indexes (400+) below the app's floating bars and sheet
    <div className="absolute inset-0 isolate z-0">
      <div ref={ref} style={{ position: "absolute", inset: 0, background: "#EFE9DE" }} aria-label="מפת שבילים" role="application" />
      <MapCredit className="map-credit z-[500]" tiles="osm" />
      {onRetry && (
        <div className="absolute left-3 z-[500] bg-white/90 rounded-full ps-3 pe-1 py-1 flex items-center gap-2 text-[12px] font-bold text-slate max-w-[calc(100%-1.5rem)]" style={{ top: "var(--map-controls-top, 0.75rem)" }} role="status" aria-live="polite">
          <span className="truncate">{reason ?? "מפה בסיסית"}</span>
          <button onClick={onRetry} className="shrink-0 rounded-full bg-white px-3 min-h-[44px] font-bold">
            ניסיון חוזר
          </button>
        </div>
      )}
    </div>
  );
}
