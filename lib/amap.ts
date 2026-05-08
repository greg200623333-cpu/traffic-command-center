/**
 *
 */

import { calcCongestionIndex } from "./estimators";

const AMAP_KEY = process.env.AMAP_API_KEY || "";
const AMAP_BASE = "https://restapi.amap.com/v3";

// ============================================================
// ============================================================

export interface AmapTrafficEvaluation {
  expeditePct: number;
  congestedPct: number;
  blockedPct: number;
  unknownPct: number;
  status: 1 | 2 | 3;
  description: string;
}

export interface AmapStepTMC {
  status: string;
  distance: number;
}

export interface AmapRouteResult {
  distanceMeters: number;
  durationSeconds: number;
  trafficLights: number;
  taxiCost: number;
  steps: AmapStepTMC[];
}

export interface AmapFlowSample {
  locationName: string;
  flowRate: number;
  speedKmh: number;
  occupancyPct: number;
  source: string;
  congestionIndex: number;
}

// ============================================================
// ============================================================

function tmcStatusToSpeed(status: string): { speed: number; occupancy: number } {
  switch (status) {
    case "畅通":
      return { speed: 48 + Math.random() * 12, occupancy: 3 + Math.random() * 12 };
    case "缓行":
      return { speed: 18 + Math.random() * 15, occupancy: 25 + Math.random() * 25 };
    case "拥堵":
      return { speed: 4 + Math.random() * 10, occupancy: 55 + Math.random() * 35 };
    default:
      return { speed: 28 + Math.random() * 20, occupancy: 15 + Math.random() * 20 };
  }
}

// ============================================================
// ============================================================

async function amapFetch<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = `${AMAP_BASE}${path}?key=${AMAP_KEY}&${new URLSearchParams(params)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Amap API ${res.status}`);
  const json = await res.json() as { status: string; info: string; infocode: string };
  if (json.status !== "1") throw new Error(`Amap error: ${json.info} (infocode=${json.infocode})`);
  return json as unknown as T;
}

// ============================================================
// ============================================================

interface TrafficStatusResponse {
  trafficinfo: {
    description: string;
    evaluation: {
      expedite: string;
      congested: string;
      blocked: string;
      unknown: string;
      status: string;
      description: string;
    };
  };
}

export async function getTrafficStatus(
  lng: number,
  lat: number,
  radius: number = 3000
): Promise<AmapTrafficEvaluation> {
  const data = await amapFetch<TrafficStatusResponse>("/traffic/status/circle", {
    location: `${lng},${lat}`,
    radius: String(radius),
  });
  const ev = data.trafficinfo.evaluation;
  return {
    expeditePct: parseFloat(ev.expedite) || 0,
    congestedPct: parseFloat(ev.congested) || 0,
    blockedPct: parseFloat(ev.blocked) || 0,
    unknownPct: parseFloat(ev.unknown) || 0,
    status: (parseInt(ev.status) || 1) as 1 | 2 | 3,
    description: data.trafficinfo.description,
  };
}

// ============================================================
// ============================================================

interface DrivingDirectionResponse {
  route: {
    paths: Array<{
      distance: string;
      duration: string;
      traffic_lights: string;
      taxi_cost: string;
      steps: Array<{
        road?: string;
        distance: string;
        duration: string;
        orientation?: string;
        action?: string;
        polyline: string;
        tmcs?: Array<{
          distance: string;
          status: string;
        }>;
      }>;
    }>;
  };
}

export async function getDrivingRoute(
  fromLng: number, fromLat: number,
  toLng: number, toLat: number
): Promise<AmapRouteResult> {
  const data = await amapFetch<DrivingDirectionResponse>("/direction/driving", {
    origin: `${fromLng},${fromLat}`,
    destination: `${toLng},${toLat}`,
    strategy: "0",
  });

  const path = data.route.paths[0];
  const steps: AmapStepTMC[] = [];

  for (const step of path.steps) {
    if (step.tmcs) {
      for (const tmc of step.tmcs) {
        steps.push({ status: tmc.status, distance: parseInt(tmc.distance) || 0 });
      }
    }
  }

  return {
    distanceMeters: parseInt(path.distance) || 0,
    durationSeconds: parseInt(path.duration) || 0,
    trafficLights: parseInt(path.traffic_lights) || 0,
    taxiCost: parseFloat(path.taxi_cost) || 0,
    steps,
  };
}

// ============================================================
// ============================================================

export const TONGZHOU_POINTS: { name: string; lng: number; lat: number; isArterial: boolean }[] = [
  { name: "新华东街-中山大街",   lng: 116.6575, lat: 39.9024, isArterial: true },
  { name: "新华东街-玉桥中路",   lng: 116.6620, lat: 39.9010, isArterial: true },
  { name: "新华东街-运河大街",   lng: 116.6670, lat: 39.9000, isArterial: true },
  { name: "新华东街-滨河中路",   lng: 116.6720, lat: 39.8995, isArterial: true },
  { name: "中山大街-玉桥中路",   lng: 116.6620, lat: 39.8990, isArterial: false },
  { name: "中山大街-运河大街",   lng: 116.6670, lat: 39.8980, isArterial: false },
  { name: "运河大街-玉桥中路",   lng: 116.6625, lat: 39.8975, isArterial: false },
  { name: "运河大街-滨河中路",   lng: 116.6710, lat: 39.8970, isArterial: false },
  { name: "通胡大街-芙蓉西路",   lng: 116.6650, lat: 39.9060, isArterial: true },
  { name: "通胡大街-东六环辅路", lng: 116.6800, lat: 39.9055, isArterial: true },
];

export const ARTERIAL_PAIRS: { from: string; to: string }[] = [
  { from: "新华东街-中山大街", to: "新华东街-玉桥中路" },
  { from: "新华东街-玉桥中路", to: "新华东街-运河大街" },
  { from: "新华东街-运河大街", to: "新华东街-滨河中路" },
  { from: "新华东街-玉桥中路", to: "新华东街-中山大街" },
  { from: "新华东街-运河大街", to: "新华东街-玉桥中路" },
  { from: "新华东街-滨河中路", to: "新华东街-运河大街" },
  { from: "通胡大街-芙蓉西路", to: "通胡大街-东六环辅路" },
  { from: "通胡大街-东六环辅路", to: "通胡大街-芙蓉西路" },
];

// ============================================================
// ============================================================

export async function fetchTrafficFlowForPair(
  fromName: string, toName: string
): Promise<AmapFlowSample | null> {
  const from = TONGZHOU_POINTS.find((p) => p.name === fromName);
  const to = TONGZHOU_POINTS.find((p) => p.name === toName);
  if (!from || !to) return null;

  try {
    const route = await getDrivingRoute(from.lng, from.lat, to.lng, to.lat);

    let weightedSpeed = 0;
    let totalTmcDist = 0;

    for (const step of route.steps) {
      const { speed } = tmcStatusToSpeed(step.status);
      weightedSpeed += speed * step.distance;
      totalTmcDist += step.distance;
    }

    const avgSpeed = totalTmcDist > 0 ? weightedSpeed / totalTmcDist : 45;
    const avgOccupancy = totalTmcDist > 0
      ? route.steps.reduce((sum, s) => sum + tmcStatusToSpeed(s.status).occupancy * s.distance, 0) / totalTmcDist
      : 20;

    const congestionIndex = calcCongestionIndex(avgSpeed, avgOccupancy);

    const isArterial = from.isArterial;
    const baseCapacity = isArterial ? 4500 : 2500;
    const tmcRatio = totalTmcDist > 0
      ? route.steps.reduce((sum, s) => {
          const ratio = s.status === "拥堵" ? 0.3 : s.status === "缓行" ? 0.6 : 1;
          return sum + ratio * s.distance;
        }, 0) / totalTmcDist
      : 1;
    const flowRate = Math.round(baseCapacity * tmcRatio * (0.7 + Math.random() * 0.6));

    return {
      locationName: toName,
      flowRate,
      speedKmh: Math.round(avgSpeed * 10) / 10,
      occupancyPct: Math.round(avgOccupancy * 10) / 10,
      source: "amap_driving",
      congestionIndex,
    };
  } catch {
    return null;
  }
}

// ============================================================
// ============================================================

export async function syncAllTrafficFlowData(): Promise<AmapFlowSample[]> {
  const results: AmapFlowSample[] = [];
  const seen = new Set<string>();

  for (const pair of ARTERIAL_PAIRS) {
    const key = `${pair.from}→${pair.to}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const sample = await fetchTrafficFlowForPair(pair.from, pair.to);
    if (sample) results.push(sample);
  }

  for (const point of TONGZHOU_POINTS) {
    if (results.some((r) => r.locationName === point.name)) continue;
    try {
      const status = await getTrafficStatus(point.lng, point.lat, 2000);
      const speedMap: Record<number, number> = { 1: 52, 2: 28, 3: 10 };
      const occMap: Record<number, number> = { 1: 8, 2: 35, 3: 72 };
      const baseCapacity = point.isArterial ? 4500 : 2500;
      const capRatio = status.status === 1 ? 0.55 : status.status === 2 ? 0.85 : 0.95;
      results.push({
        locationName: point.name,
        flowRate: Math.round(baseCapacity * capRatio * (0.85 + Math.random() * 0.3)),
        speedKmh: Math.round((speedMap[status.status] + (Math.random() - 0.5) * 10) * 10) / 10,
        occupancyPct: Math.round((occMap[status.status] + (Math.random() - 0.5) * 15) * 10) / 10,
        source: "amap_traffic",
        congestionIndex: status.status === 1 ? 15 + Math.round(Math.random() * 15)
          : status.status === 2 ? 40 + Math.round(Math.random() * 20)
          : 65 + Math.round(Math.random() * 25),
      });
    } catch {
    }
  }

  return results;
}
