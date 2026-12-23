"use client";
import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, LngLatBoundsLike, Map as MLMap } from "maplibre-gl";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { hasWebGL2, lineFeatures, pointFeatures, SELECTED_COLOUR, STATUS_COLOUR } from "@/lib/mapFeatures";
import { onScrub } from "@/lib/scrub";
import { MapCredit } from "./Credit";
import type { BBox, Trail } from "@/lib/types";
import { pointAt, routeOf } from "@/lib/walk";

const FallbackMap = dynamic(() => import("./FallbackMap"), { ssr: false, loading: () => <div className="absolute inset-0 skeleton" /> });

if (typeof window !== "undefined") {
  maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
  if (maplibregl.getRTLTextPluginStatus() === "unavailable") maplibregl.setRTLTextPlugin("/maplibre/rtl-text.js", true).catch(() => {});
}

export const ISRAEL_BOUNDS: LngLatBoundsLike = [
  [34.25, 29.45],
  [35.9, 33.35],
];

const STYLE_URL = process.env.NEXT_PUBLIC_MAP_STYLE_URL || "https://tiles.openfreemap.org/styles/liberty";

export interface MapSelection {
  trailId: string | null;
  segmentId: string | null;
}

type Pad = { top: number; bottom: number; left: number; right: number };

interface Props {
  trails: Trail[];
  completed: Set<string>;
  selection?: MapSelection;
  onSelect?: (s: MapSelection) => void;
  onViewChange?: (bbox: BBox) => void;
  focus?: BBox | null;
  track?: [number, number][] | null;
  interactive?: boolean;
  showControls?: boolean;
  showPoints?: boolean;
  /** The browsing map: only starting points, and the line of the route you picked. */
  pointsOnly?: boolean;
  className?: string;
  /** Show only routes the user has started or completed. */
  onlyCompleted?: boolean;
  fitPadding?: Pad;
  /** Start / end markers for a single-route map. A loop shows one shared start–finish point. */
  endpoints?: { start?: [number, number] | null; end?: [number, number] | null } | null;
}

/** Our palette applied to the basemap style *before* the map is created, so the very first frame is
 *  already ours (no flash of the stock map). Only city and sea names stay; borders and country labels go. */
function summerStyle(style: maplibregl.StyleSpecification): maplibregl.StyleSpecification {
  const hide = (l: { layout?: Record<string, unknown> }) => (l.layout = { ...(l.layout ?? {}), visibility: "none" });
  for (const l of style.layers as (maplibregl.LayerSpecification & { paint?: Record<string, unknown>; layout?: Record<string, unknown> })[]) {
    const id = l.id.toLowerCase();
    const paint = (k: string, v: unknown) => (l.paint = { ...(l.paint ?? {}), [k]: v });
    if (l.type === "symbol") {
      if (!/^(label_city|water_name)/.test(id)) hide(l);
      else {
        paint("text-color", "#4A5B5E");
        paint("text-halo-color", "rgba(250,248,244,.92)");
        paint("text-halo-width", 1.4);
      }
      continue;
    }
    if (l.type === "fill-extrusion" || (l.type === "line" && /(boundary|admin)/.test(id))) {
      hide(l);
      continue;
    }
    if (l.type === "background") paint("background-color", "#F4F2EA");
    else if (l.type === "fill" && id.includes("water")) paint("fill-color", "#C6E3F1");
    else if (l.type === "line" && /water|river|stream/.test(id)) paint("line-color", "#A9CFE0");
    else if (l.type === "fill" && /(wood|forest)/.test(id)) paint("fill-color", "#CFDDB8");
    else if (l.type === "fill" && /(park|grass|meadow|scrub|landcover)/.test(id)) paint("fill-color", "#E2EBD2");
    else if (l.type === "fill" && /(sand|beach|bare)/.test(id)) paint("fill-color", "#F3E3C6");
    else if (l.type === "fill" && /(residential|landuse|built)/.test(id)) paint("fill-color", "#ECEFEC");
    else if (l.type === "fill" && id.includes("building")) paint("fill-color", "#E1E5E3");
  }
  return style;
}

export default function TrailMap(props: Props) {
  const [mode, setMode] = useState<"probe" | "vector" | "fallback">("probe");
  const [reason, setReason] = useState<string | null>(null);
  useEffect(() => {
    if (hasWebGL2()) setMode("vector");
    else {
      setReason("מפה בסיסית");
      setMode("fallback");
    }
  }, []);
  if (mode === "probe")
    return (
      <div className={props.className || "relative"}>
        <div className="absolute inset-0 skeleton" />
      </div>
    );
  if (mode === "fallback")
    return (
      <div className={props.className || "relative"}>
        <FallbackMap
          trails={props.trails}
          completed={props.completed}
          selection={props.selection}
          onSelect={props.onSelect}
          onViewChange={props.onViewChange}
          focus={props.focus}
          onlyMine={props.onlyCompleted}
          showPoints={props.showPoints}
          pointsOnly={props.pointsOnly}
          endpoints={props.endpoints}
          reason={reason}
          onRetry={() => (hasWebGL2() ? setMode("vector") : setReason("המכשיר עדיין לא תומך במפה המלאה — מוצגת מפה בסיסית"))}
        />
      </div>
    );
  return (
    <VectorMap
      {...props}
      onFail={(r) => {
        setReason(r);
        setMode("fallback");
      }}
    />
  );
}

function endsGeo(e?: { start?: [number, number] | null; end?: [number, number] | null } | null): GeoJSON.FeatureCollection {
  const f: GeoJSON.Feature[] = [];
  if (e?.start) f.push({ type: "Feature", properties: { k: "start", l: e.end ? "התחלה" : "התחלה וסיום" }, geometry: { type: "Point", coordinates: e.start } });
  if (e?.end) f.push({ type: "Feature", properties: { k: "end", l: "סיום" }, geometry: { type: "Point", coordinates: e.end } });
  return { type: "FeatureCollection", features: f };
}

function VectorMap({
  trails,
  completed,
  selection,
  onSelect,
  onViewChange,
  focus,
  track,
  interactive = true,
  showControls = false,
  showPoints = true,
  pointsOnly = false,
  className = "",
  onlyCompleted = false,
  fitPadding = { top: 40, bottom: 40, left: 40, right: 40 },
  endpoints,
  onFail,
}: Props & { onFail: (reason: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const [ready, setReady] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locMsg, setLocMsg] = useState<string | null>(null);
  const meMarker = useRef<maplibregl.Marker | null>(null);
  const padRef = useRef(fitPadding);
  padRef.current = fitPadding;
  const cb = useRef({ onSelect, onViewChange, onFail });
  cb.current = { onSelect, onViewChange, onFail };

  const picked = selection?.trailId ?? null;
  const lines = useMemo(() => lineFeatures(pointsOnly ? trails.filter((t) => t.id === picked) : trails, completed, onlyCompleted), [trails, completed, onlyCompleted, pointsOnly, picked]);
  const points = useMemo(() => {
    const f = showPoints ? pointFeatures(trails, completed, onlyCompleted).features : [];
    const of = (s: string) => ({ type: "FeatureCollection" as const, features: f.filter((x) => x.properties!.status === s) });
    return { todo: of("todo"), done: of("done") };
  }, [trails, completed, showPoints, onlyCompleted]);

  useEffect(() => {
    if (!ref.current) return;
    let cancelled = false;
    let teardown = () => {};
    fetch(STYLE_URL)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((json: maplibregl.StyleSpecification) => {
        if (!cancelled) teardown = start(summerStyle(json));
      })
      .catch(() => !cancelled && cb.current.onFail("מפה בסיסית — רקע המפה לא נטען"));
    return () => {
      cancelled = true;
      teardown();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function start(style: maplibregl.StyleSpecification): () => void {
    if (!ref.current) return () => {};
    let map: MLMap;
    try {
      map = new maplibregl.Map({
        container: ref.current,
        style,
        bounds: focus ?? ISRAEL_BOUNDS,
        fitBoundsOptions: { padding: 40 },
        maxBounds: [
          [32.5, 28.5],
          [37.5, 34.5],
        ],
        interactive,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
      });
    } catch (e) {
      cb.current.onFail(`מפה בסיסית (${String((e as Error)?.message || "שגיאת תצוגה").slice(0, 40)})`);
      return () => {};
    }
    mapRef.current = map;
    // The map stays clean by the owner's decision; OpenStreetMap and OpenFreeMap are credited on /credits.
    map.touchZoomRotate.disableRotation();
    const styleTimer = setTimeout(() => {
      if (!map.isStyleLoaded()) cb.current.onFail("מפה בסיסית — רקע המפה לא נטען");
    }, 15000);
    map.getCanvas().addEventListener("webglcontextlost", () => cb.current.onFail("מפה בסיסית — תצוגת המפה נעצרה"));

    map.on("load", () => {
      clearTimeout(styleTimer);

      map.addSource("trails", { type: "geojson", data: lines });
      const width = (thin: number, thick: number): maplibregl.ExpressionSpecification => ["interpolate", ["linear"], ["zoom"], 7, thin, 13, thick];
      const round = { "line-cap": "round", "line-join": "round" } as const;
      map.addLayer({ id: "trails-casing", type: "line", source: "trails", layout: round, paint: { "line-color": "#FFFFFF", "line-width": width(6, 11), "line-opacity": 0.95 } });
      map.addLayer({ id: "trails-line", type: "line", source: "trails", layout: round, paint: { "line-color": ["get", "c"], "line-width": width(3, 6) } });
      map.addLayer({ id: "trails-hit", type: "line", source: "trails", paint: { "line-color": "#000", "line-opacity": 0, "line-width": 22 } });

      map.addSource("points", { type: "geojson", data: points.todo, cluster: true, clusterRadius: 38, clusterMaxZoom: 10 });
      map.addLayer({
        id: "clusters",
        type: "circle",
        source: "points",
        filter: ["has", "point_count"],
        paint: {
          "circle-color": STATUS_COLOUR.todo,
          "circle-radius": ["step", ["get", "point_count"], 11, 10, 13, 50, 16, 200, 19],
          "circle-stroke-color": "#FFFFFF",
          "circle-stroke-width": 2,
          "circle-opacity": 0.92,
        },
      });
      map.addLayer({ id: "cluster-count", type: "symbol", source: "points", filter: ["has", "point_count"], layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 11.5, "text-allow-overlap": true }, paint: { "text-color": "#FFFFFF", "text-halo-color": "rgba(0,0,0,.15)", "text-halo-width": 0.6 } });
      const dot = (k: number): maplibregl.ExpressionSpecification => ["interpolate", ["linear"], ["zoom"], 7, ["case", ["==", ["get", "major"], 1], 5.5 + k, 4 + k], 14, ["case", ["==", ["get", "major"], 1], 8 + k, 6.5 + k]];
      map.addLayer({ id: "point", type: "circle", source: "points", filter: ["!", ["has", "point_count"]], paint: { "circle-color": STATUS_COLOUR.todo, "circle-radius": dot(0), "circle-stroke-color": "#FFFFFF", "circle-stroke-width": 2 } });
      // What you walked is never folded into a group: always its own green point, on top, at every zoom.
      map.addSource("points-done", { type: "geojson", data: points.done });
      map.addLayer({ id: "point-done", type: "circle", source: "points-done", paint: { "circle-color": STATUS_COLOUR.done, "circle-radius": dot(2.5), "circle-stroke-color": "#FFFFFF", "circle-stroke-width": 2.5 } });
      map.addSource("ends", { type: "geojson", data: ends });
      map.addLayer({ id: "ends", type: "circle", source: "ends", paint: { "circle-radius": 7, "circle-color": ["match", ["get", "k"], "end", "#253C40", "#FFFFFF"], "circle-stroke-color": "#253C40", "circle-stroke-width": 3 } });
      map.addLayer({ id: "ends-label", type: "symbol", source: "ends", layout: { "text-field": ["get", "l"], "text-font": ["Noto Sans Bold"], "text-size": 12, "text-offset": [0, 1.4], "text-anchor": "top" }, paint: { "text-color": "#253C40", "text-halo-color": "#FFFFFF", "text-halo-width": 1.6 } });

      map.addSource("track", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({ id: "track", type: "line", source: "track", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": SELECTED_COLOUR, "line-width": 3.5, "line-dasharray": [1, 1.6] } });

      map.addSource("scrub", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({ id: "scrub", type: "circle", source: "scrub", paint: { "circle-radius": 9, "circle-color": "#D34C5B", "circle-stroke-color": "#FFFFFF", "circle-stroke-width": 3.5 } });

      if (interactive) {
        const pick = (trailId: string, segId: string | null) => cb.current.onSelect?.({ trailId, segmentId: segId || null });
        map.on("click", "trails-hit", (e) => {
          const p = e.features?.[0]?.properties as { trailId: string; segId: string } | undefined;
          if (p && !map.queryRenderedFeatures(e.point, { layers: ["point", "point-done"] }).length) pick(p.trailId, p.segId);
        });
        map.on("click", ["point", "point-done"], (e) => {
          const p = e.features?.[0]?.properties as { trailId: string; segId: string } | undefined;
          if (p) pick(p.trailId, p.segId);
        });
        map.on("click", "clusters", async (e) => {
          const f = e.features?.[0];
          if (!f) return;
          const zoom = await (map.getSource("points") as GeoJSONSource).getClusterExpansionZoom(f.properties!.cluster_id);
          map.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom: zoom + 0.3, duration: 600 });
        });
        map.on("click", (e) => {
          if (!map.queryRenderedFeatures(e.point, { layers: ["trails-hit", "point", "point-done", "clusters"] }).length) cb.current.onSelect?.({ trailId: null, segmentId: null });
        });
        for (const layer of ["trails-hit", "point", "point-done", "clusters"]) {
          map.on("mouseenter", layer, () => (map.getCanvas().style.cursor = "pointer"));
          map.on("mouseleave", layer, () => (map.getCanvas().style.cursor = ""));
        }
      }
      const emit = () => {
        const b = map.getBounds();
        cb.current.onViewChange?.([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]);
      };
      map.on("moveend", emit);
      emit();
      setReady(true);
    });

    return () => {
      clearTimeout(styleTimer);
      map.remove();
      mapRef.current = null;
    };
  }

  useEffect(() => {
    if (ready) (mapRef.current?.getSource("trails") as GeoJSONSource | undefined)?.setData(lines);
  }, [lines, ready]);
  useEffect(() => {
    if (!ready) return;
    (mapRef.current?.getSource("points") as GeoJSONSource | undefined)?.setData(points.todo);
    (mapRef.current?.getSource("points-done") as GeoJSONSource | undefined)?.setData(points.done);
  }, [points, ready]);
  const ends = useMemo(() => endsGeo(endpoints), [endpoints?.start?.[0], endpoints?.start?.[1], endpoints?.end?.[0], endpoints?.end?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (ready) (mapRef.current?.getSource("ends") as GeoJSONSource | undefined)?.setData(ends);
  }, [ends, ready]);

  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    // One segment picked: the rest of the trail steps back.
    const seg = selection?.segmentId;
    const on = seg && lines.features.length > 1 ? (["case", ["==", ["get", "segId"], seg], 1, 0.28] as maplibregl.ExpressionSpecification) : 1;
    m.setPaintProperty("trails-line", "line-opacity", on);
    m.setPaintProperty("trails-casing", "line-opacity", on);
  }, [selection, ready, lines]);

  // The point under the finger on the height graph (lib/scrub.ts). Only for a route that is one unbroken line.
  useEffect(() => {
    const route = ready && trails.length === 1 ? routeOf(trails[0], false, 0) : null;
    if (!route) return;
    return onScrub((part) => {
      (mapRef.current?.getSource("scrub") as GeoJSONSource | undefined)?.setData({
        type: "FeatureCollection",
        features: part == null ? [] : [{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: pointAt(route, part * route.km) } }],
      });
    });
  }, [trails, ready]);

  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m || !focus) return;
    if (focus[0] === focus[2] && focus[1] === focus[3]) m.flyTo({ center: [focus[0], focus[1]], zoom: Math.max(m.getZoom(), 12.5), duration: 800 });
    else
      m.fitBounds(
        [
          [focus[0], focus[1]],
          [focus[2], focus[3]],
        ],
        { padding: padRef.current, maxZoom: 14, duration: 900, essential: false },
      );
  }, [focus, ready]);

  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    (m.getSource("track") as GeoJSONSource | undefined)?.setData({
      type: "FeatureCollection",
      features: track && track.length > 1 ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: track } }] : [],
    });
  }, [track, ready]);

  function locate() {
    if (!("geolocation" in navigator)) return setLocMsg("הדפדפן לא תומך באיתור מיקום.");
    setLocating(true);
    setLocMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const m = mapRef.current;
        if (!m) return;
        const ll: [number, number] = [pos.coords.longitude, pos.coords.latitude];
        if (!meMarker.current) {
          const el = document.createElement("div");
          el.style.cssText = "width:18px;height:18px;border-radius:50%;background:#7E906A;box-shadow:0 0 0 4px #fff,0 0 0 12px rgba(63,140,171,.22)";
          meMarker.current = new maplibregl.Marker({ element: el });
        }
        meMarker.current.setLngLat(ll).addTo(m);
        m.flyTo({ center: ll, zoom: Math.max(m.getZoom(), 12), duration: 900 });
      },
      (err) => {
        setLocating(false);
        setLocMsg(err.code === err.PERMISSION_DENIED ? "הגישה למיקום חסומה בדפדפן." : "לא הצלחנו לאתר מיקום.");
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 },
    );
  }

  return (
    <div className={className || "relative"}>
      {/* hidden until our style and the trails are on it, then a soft fade — no flash of a stock map */}
      <div ref={ref} style={{ position: "absolute", inset: 0, background: "#F4F2EA", opacity: ready ? 1 : 0, transition: "opacity .45s ease" }} role="application" aria-label="מפת שבילים" />
      {ready && <MapCredit className="map-credit" />}
      {showControls && ready && (
        <div className="absolute left-3 flex flex-col items-start gap-2" style={{ top: "var(--map-controls-top, 0.75rem)" }}>
          {locMsg && (
            <p className="glass max-w-[200px] rounded-2xl px-3 py-2 text-xs text-danger" role="status">
              {locMsg}
            </p>
          )}
          <button onClick={locate} disabled={locating} className="glass rounded-full px-4 min-h-[44px] text-[13px] font-bold text-slate" aria-label="המיקום שלי">
            {locating ? "מאתר…" : "המיקום שלי"}
          </button>
        </div>
      )}
    </div>
  );
}
