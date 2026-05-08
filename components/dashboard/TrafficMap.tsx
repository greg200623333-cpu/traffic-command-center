"use client";

import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Map as ReactMap, MapRef, useControl } from "react-map-gl/maplibre";
import { ScatterplotLayer, ArcLayer, ColumnLayer } from "@deck.gl/layers";
import { HeatmapLayer } from "@deck.gl/aggregation-layers";
import { MapboxOverlay } from "@deck.gl/mapbox";
import type { MapViewState } from "@deck.gl/core";
import { resolveBasemapConfig, TONGZHOU_CENTER, DEFAULT_ZOOM, MIN_ZOOM, MAX_ZOOM, CARTO_DARK_TILE_URL } from "@/lib/map-config";
import LayerToggle from "./LayerToggle";

export interface FlowPoint {
  id: string;
  name: string;
  lng: number;
  lat: number;
  speedKmh: number;
  occupancyPct: number;
  flowRate: number;
  congestionIndex: number;
}

export interface TrafficMapProps {
  flowPoints?: FlowPoint[];
  onPointClick?: (point: FlowPoint) => void;
  selectedPointId?: string | null;
  className?: string;
  height?: string;
}

function congestionColor(index: number): [number, number, number] {
  if (index < 30) { const t = index / 30; return [Math.round(34 + t * 200), Math.round(197 - t * 50), Math.round(94 - t * 50)]; }
  else if (index < 60) { const t = (index - 30) / 30; return [Math.round(234 + t * 15), Math.round(179 - t * 80), Math.round(8 + t * 60)]; }
  else { const t = Math.min(1, (index - 60) / 40); return [Math.round(249 - t * 30), Math.round(99 - t * 99), Math.round(68 - t * 68)]; }
}

function pseudoHash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) { h = ((h << 5) - h) + str.charCodeAt(i); h |= 0; }
  return Math.abs(h) / 2147483648;
}

const ARTERIAL_EDGES: [string, string][] = [
  ["新华东街-中山大街", "新华东街-玉桥中路"],
  ["新华东街-玉桥中路", "新华东街-运河大街"],
  ["新华东街-运河大街", "新华东街-滨河中路"],
  ["新华东街-中山大街", "中山大街-玉桥中路"],
  ["中山大街-玉桥中路", "中山大街-运河大街"],
  ["新华东街-玉桥中路", "中山大街-玉桥中路"],
  ["中山大街-玉桥中路", "运河大街-玉桥中路"],
  ["新华东街-运河大街", "中山大街-运河大街"],
  ["中山大街-运河大街", "运河大街-玉桥中路"],
  ["运河大街-玉桥中路", "运河大街-滨河中路"],
  ["通胡大街-芙蓉西路", "通胡大街-东六环辅路"],
];

function buildArcData(points: FlowPoint[]) {
  const pointMap = new Map(points.map((p) => [p.name, p] as [string, FlowPoint]));
  const arcs: { from: [number, number]; to: [number, number]; intensity: number }[] = [];

  for (const [fromName, toName] of ARTERIAL_EDGES) {
    const fromP = pointMap.get(fromName);
    const toP = pointMap.get(toName);
    if (!fromP || !toP) continue;
    const avgCI = (fromP.congestionIndex + toP.congestionIndex) / 2;
    arcs.push({
      from: [fromP.lng, fromP.lat],
      to: [toP.lng, toP.lat],
      intensity: 0.3 + Math.min(0.7, avgCI / 80),
    });
  }

  for (const p of points) {
    const baseAngles = [225, 135, 45];
    const distance = 0.003;
    for (let d = 0; d < baseAngles.length; d++) {
      const seed = pseudoHash(`${p.name}_${d}`);
      const angleRad = (baseAngles[d] + seed * 15 - 7.5) * Math.PI / 180;
      arcs.push({
        from: [p.lng + Math.cos(angleRad) * distance, p.lat + Math.sin(angleRad) * distance * 0.7],
        to: [p.lng, p.lat],
        intensity: 0.15 + Math.min(0.6, Math.max(0, Number(p.congestionIndex) || 0) / 120),
      });
    }
  }
  return arcs;
}

function DeckGLOverlay(props: {
  flowPoints: FlowPoint[];
  selectedPointId?: string | null;
  onPointClick?: (p: FlowPoint) => void;
  layerVisibility?: Record<string, boolean>;
}) {
  const { flowPoints, selectedPointId, onPointClick, layerVisibility } = props;
  const vis = layerVisibility ?? { heatmap: true, arcs: true, columns: true, scatter: true };
  const fpLen = flowPoints.length;

  // Animation frame counter for pulsing effects
  const [animFrame, setAnimFrame] = useState(0);
  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    const startAnim = () => { timer = setInterval(() => setAnimFrame((f) => f + 1), 2000); };
    const stopAnim = () => clearInterval(timer);
    const onVis = () => { if (document.hidden) stopAnim(); else startAnim(); };
    document.addEventListener("visibilitychange", onVis);
    startAnim();
    return () => { stopAnim(); document.removeEventListener("visibilitychange", onVis); };
  }, []);

  const pulse = 1 + 0.15 * Math.sin(animFrame * Math.PI / 3);
  const scatterLayer = useMemo(() =>
    new ScatterplotLayer<FlowPoint>({
      id: "intersection-scatter",
      data: flowPoints, pickable: true,
      radiusUnits: "pixels", radiusMinPixels: 6, radiusMaxPixels: 24,
      getPosition: (d) => [d.lng, d.lat],
      getRadius: (d) => Math.round((d.congestionIndex >= 70 ? 18 : d.congestionIndex >= 40 ? 12 : 8) * pulse),
      getFillColor: (d) => { const c = congestionColor(d.congestionIndex); return d.id === selectedPointId ? [255, 255, 255] : c; },
      getLineColor: (d) => (d.id === selectedPointId ? [0, 255, 136] : [255, 255, 255]),
      getLineWidth: (d) => (d.id === selectedPointId ? 3 : 1.5),
      opacity: 0.9,
      onClick: (info) => { if (info.object && onPointClick) onPointClick(info.object as FlowPoint); },
      updateTriggers: { getRadius: [animFrame, selectedPointId] },
    }), [flowPoints, selectedPointId, onPointClick, animFrame]
  );

  const flowPointsKey = useMemo(() => flowPoints.map((p) => p.name).join("|"), [flowPoints]);
  const flowPointsPositionKey = useMemo(() => flowPoints.map((d) => `${d.lng},${d.lat}`).join("|"), [flowPoints]);

  const heatmapLayer = useMemo(() =>
    fpLen > 0 ? new HeatmapLayer<FlowPoint>({
      id: "congestion-heatmap", data: flowPoints,
      getPosition: (d) => [d.lng, d.lat],
      getWeight: (d) => d.congestionIndex / 100,
      radiusPixels: 60, intensity: 0.5, threshold: 0.15, opacity: 0.4,
      colorRange: [[34, 197, 94, 0], [34, 197, 94, 120], [234, 179, 8, 180], [249, 115, 22, 220], [239, 68, 68, 255]],
      updateTriggers: {
        getPosition: flowPointsPositionKey,
        getWeight: animFrame,
      },
    }) : null
  , [flowPoints, animFrame]);

  const arcData = useMemo(() => buildArcData(flowPoints), [flowPointsKey]);

  const arcLayer = useMemo(() =>
    fpLen > 0 ? new ArcLayer({
      id: "flow-arcs", data: arcData,
      getSourcePosition: (d) => d.from,
      getTargetPosition: (d) => d.to,
      getSourceColor: [0, 255, 136, 60],
      getTargetColor: [0, 200, 100, 100],
      getWidth: (d) => d.intensity * 2,
      getHeight: 0.15, greatCircle: true, opacity: 0.55,
      updateTriggers: { getWidth: animFrame, getSourceColor: animFrame },
    }) : null
  , [arcData, animFrame]);

  const columnLayer = useMemo(() =>
    fpLen > 0 ? new ColumnLayer<FlowPoint>({
      id: "queue-columns", data: flowPoints,
      getPosition: (d) => [d.lng, d.lat],
      getElevation: (d) => Math.max(50, d.congestionIndex * 100 + d.occupancyPct * 2),
      getFillColor: (d) => { const c = congestionColor(Math.max(20, d.congestionIndex)); return [...c, 170]; },
      radius: 30, elevationScale: 1, extruded: true,
      pickable: false, opacity: 0.7,
    }) : null
  , [flowPoints]);

  const layers = [
    vis.heatmap && heatmapLayer,
    vis.arcs && arcLayer,
    vis.columns && columnLayer,
    vis.scatter && scatterLayer,
  ].filter((layer): layer is NonNullable<typeof layer> => layer != null);

  const overlay = useControl<MapboxOverlay>(
    () => new MapboxOverlay({
      layers, interleaved: true,
      getTooltip: ({ object }: { object?: any }) => {
        if (!object || typeof object.name !== "string") return null;
        return object.speedKmh !== undefined
          ? `${object.name}\n车速: ${object.speedKmh} km/h | 占有率: ${object.occupancyPct}%\n拥堵指数: ${object.congestionIndex}`
          : null;
      },
    })
  );
  overlay.setProps({ layers });
  return null;
}

export default function TrafficMap({
  flowPoints = [], onPointClick, selectedPointId, className = "", height = "600px",
}: TrafficMapProps) {
  const mapRef = useRef<MapRef>(null);
  const [viewState, setViewState] = useState<MapViewState>({
    longitude: TONGZHOU_CENTER[0], latitude: TONGZHOU_CENTER[1],
    zoom: DEFAULT_ZOOM, minZoom: MIN_ZOOM, maxZoom: MAX_ZOOM,
    pitch: 45, bearing: 0,
  });
  const [mapStyle, setMapStyle] = useState<string | object>("");
  const [isLoading, setIsLoading] = useState(true);
  const [layerVisibility, setLayerVisibility] = useState({
    heatmap: true, arcs: true, columns: true, scatter: true,
  });

  useEffect(() => {
    const config = resolveBasemapConfig();
    setIsLoading(true);

    if (config.provider === "maptiler") {
      setMapStyle(config.styleUrl);
      setIsLoading(false);
    } else if (config.provider === "tianditu") {
      setMapStyle({
        version: 8,
        sources: {
          carto: { type: "raster", tiles: [CARTO_DARK_TILE_URL], tileSize: 256 },
        },
        layers: [{ id: "carto-layer", type: "raster", source: "carto" }],
      });
      setIsLoading(false);
    } else {
      setMapStyle({
        version: 8,
        sources: { carto: { type: "raster", tiles: [CARTO_DARK_TILE_URL], tileSize: 256, attribution: '© CARTO © OSM' } },
        layers: [{ id: "carto-layer", type: "raster", source: "carto" }],
      });
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    (window as any).__trafficMapTest = {
      get flowPoints() { return flowPoints; },
      triggerClick: (index: number) => {
        if (flowPoints[index] && onPointClick) onPointClick(flowPoints[index]);
      },
    };
    return () => { delete (window as any).__trafficMapTest; };
  }, [flowPoints, onPointClick]);

  if (isLoading || !mapStyle) {
    return (
      <div className={`rounded-xl border border-white/10 bg-neutral-900 flex items-center justify-center ${className}`} style={{ height }}>
        <div className="flex flex-col items-center gap-2">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-radar-green/30 border-t-radar-green" />
          <p className="text-neutral-500 text-sm font-mono">正在加载地图引擎...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-xl border border-white/10 overflow-hidden relative ${className}`} style={{ height }} data-testid="traffic-map-container">
      <ReactMap
        ref={mapRef}
        {...viewState}
        onMove={(evt) => setViewState(evt.viewState as MapViewState)}
        mapStyle={mapStyle}
        mapLib={maplibregl}
        attributionControl={{} as any}
        style={{ width: "100%", height: "100%" }}
      >
        <DeckGLOverlay flowPoints={flowPoints} selectedPointId={selectedPointId} onPointClick={onPointClick} layerVisibility={layerVisibility} />
      </ReactMap>
      <LayerToggle
        visibility={layerVisibility}
        onChange={(key) => setLayerVisibility((prev) => ({ ...prev, [key]: !prev[key as keyof typeof prev] }))}
      />
    </div>
  );
}
