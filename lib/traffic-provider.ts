/**
 *
 *
 */

import {
  tencentEstimator,
  amapEstimator,
  amapTmcEstimator,
  baiduEstimator,
} from "./estimators";
import type { FlowEstimator, EstimationInput } from "./estimators";

// ============================================================
// ============================================================

export const INTERSECTIONS = [
  { name: "新华东街-中山大街",   lng: 116.6575, lat: 39.9024, road: "arterial" as const },
  { name: "新华东街-玉桥中路",   lng: 116.6620, lat: 39.9010, road: "arterial" as const },
  { name: "新华东街-运河大街",   lng: 116.6670, lat: 39.9000, road: "arterial" as const },
  { name: "新华东街-滨河中路",   lng: 116.6720, lat: 39.8995, road: "arterial" as const },
  { name: "中山大街-玉桥中路",   lng: 116.6620, lat: 39.8990, road: "secondary" as const },
  { name: "中山大街-运河大街",   lng: 116.6670, lat: 39.8980, road: "secondary" as const },
  { name: "运河大街-玉桥中路",   lng: 116.6625, lat: 39.8975, road: "secondary" as const },
  { name: "运河大街-滨河中路",   lng: 116.6710, lat: 39.8970, road: "secondary" as const },
  { name: "通胡大街-芙蓉西路",   lng: 116.6650, lat: 39.9060, road: "arterial" as const },
  { name: "通胡大街-东六环辅路", lng: 116.6800, lat: 39.9055, road: "arterial" as const },
];

export const ARTERIAL_PAIRS = [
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

export interface TrafficSample {
  locationName: string;
  flowRate: number;
  speedKmh: number;
  occupancyPct: number;
  congestionIndex: number;
  source: string;
}

interface QuotaTracker {
  daily: number;
  used: number;
  resetAt: number;
}

// ============================================================
// ============================================================

const KEYS = {
  amap: process.env.AMAP_API_KEY || "",
  tencent: process.env.TENCENT_MAP_KEY || "",
  baidu: process.env.BAIDU_MAP_AK || "",
};

// ============================================================
// ============================================================

const quota: Record<string, QuotaTracker> = {
  tencent: { daily: 5000, used: 0, resetAt: Date.now() + 86400000 },
  amap:    { daily: 10000, used: 0, resetAt: Date.now() + 86400000 },
  baidu:   { daily: 3000, used: 0, resetAt: Date.now() + 86400000 },
};

function resetQuota(name: string) {
  if (Date.now() > quota[name].resetAt) {
    quota[name].used = 0;
    quota[name].resetAt = Date.now() + 86400000;
  }
}

function consumeQuota(name: string, n: number): boolean {
  resetQuota(name);
  if (quota[name].used + n > quota[name].daily) return false;
  quota[name].used += n;
  return true;
}

function refundQuota(name: string, n: number) {
  quota[name].used = Math.max(0, quota[name].used - n);
}

// ============================================================
// Response validation helpers
// ============================================================

function isNonEmptyArray<T>(v: unknown): v is T[] {
  return Array.isArray(v) && v.length > 0;
}

function validAmapStatus(s: string): s is "1" | "2" | "3" {
  return s === "1" || s === "2" || s === "3";
}

// ============================================================
// ============================================================

interface TencentRouteResponse {
  status: number;
  message: string;
  result: {
    routes: Array<{
      distance: number;
      duration: number;
      traffic_light_count: number;
      steps: Array<{ road_name: string; distance: number }>;
    }>;
  };
}

async function tencentDriving(fromLng: number, fromLat: number, toLng: number, toLat: number) {
  if (quota.tencent.used >= quota.tencent.daily) return null;
  const url = `https://apis.map.qq.com/ws/direction/v1/driving?from=${fromLat},${fromLng}&to=${toLat},${toLng}&key=${KEYS.tencent}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const data = await res.json() as TencentRouteResponse;
    if (data.status !== 0 || !isNonEmptyArray(data.result?.routes)) return null;
    const route = data.result.routes[0];
    return {
      distanceMeters: route.distance,
      durationSeconds: route.duration * 60,
      trafficLights: route.traffic_light_count,
    };
  } catch {
    return null;
  }
}

interface AmapTrafficResponse {
  status: string;
  trafficinfo: {
    evaluation: {
      expedite: string;
      congested: string;
      blocked: string;
      status: string;
      description: string;
    };
  };
}

async function amapTrafficStatus(lng: number, lat: number) {
  if (quota.amap.used >= quota.amap.daily) return null;
  const url = `https://restapi.amap.com/v3/traffic/status/circle?key=${KEYS.amap}&location=${lng},${lat}&radius=2000`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const data = await res.json() as AmapTrafficResponse;
    if (data.status !== "1" || !data.trafficinfo?.evaluation) return null;
    const ev = data.trafficinfo.evaluation;
    const rawStatus = ev.status;
    if (!validAmapStatus(rawStatus)) return null;
    return {
      expeditePct: parseFloat(ev.expedite),
      congestedPct: parseFloat(ev.congested),
      blockedPct: parseFloat(ev.blocked),
      status: parseInt(rawStatus) as 1 | 2 | 3,
    };
  } catch {
    return null;
  }
}

// ============================================================
// ============================================================

interface AmapTmcResponse {
  status: string;
  route: {
    paths: Array<{
      distance: number;
      duration: number;
      steps: Array<{
        road: string;
        distance: number;
        duration: number;
        tmcs?: Array<{ status: string; distance: number }>;
      }>;
    }>;
  };
}

async function amapTmcDriving(fromLng: number, fromLat: number, toLng: number, toLat: number) {
  if (quota.amap.used + 1 > quota.amap.daily) return null;
  const url = `https://restapi.amap.com/v3/direction/driving?origin=${fromLng},${fromLat}&destination=${toLng},${toLat}&key=${KEYS.amap}&extensions=all`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const data = await res.json() as AmapTmcResponse;
    if (data.status !== "1" || !data.route.paths[0]) return null;
    const path = data.route.paths[0];
    const tmcStepCount = path.steps.reduce(
      (sum, s) => sum + (s.tmcs?.length ?? 0),
      0,
    );
    return {
      distanceMeters: Number(path.distance),
      durationSeconds: Number(path.duration),
      tmcStepCount,
    };
  } catch {
    return null;
  }
}

interface BaiduRouteResponse {
  status: number;
  result: {
    traffic_condition: number;
    routes: Array<{ distance: number; duration: number }>;
  };
}

async function baiduDriving(fromLng: number, fromLat: number, toLng: number, toLat: number) {
  if (quota.baidu.used >= quota.baidu.daily) return null;
  const url = `https://api.map.baidu.com/direction/v1?mode=driving&origin=${fromLat},${fromLng}&destination=${toLat},${toLng}&origin_region=Beijing&destination_region=Beijing&ak=${KEYS.baidu}&output=json`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const data = await res.json() as BaiduRouteResponse;
    if (data.status !== 0) return null;
    const route = data.result.routes[0];
    return {
      distanceMeters: route.distance,
      durationSeconds: route.duration,
      trafficCondition: data.result.traffic_condition,
    };
  } catch {
    return null;
  }
}

// ============================================================
// ============================================================

function estimateAndPush(
  results: TrafficSample[],
  estimator: FlowEstimator,
  locationName: string,
  roadType: "arterial" | "secondary",
  input: EstimationInput,
) {
  const est = estimator.estimate(input);
  results.push({
    locationName,
    flowRate: est.flowRate,
    speedKmh: est.speedKmh,
    occupancyPct: est.occupancyPct,
    congestionIndex: est.congestionIndex,
    source: estimator.name,
  });
}

// ============================================================
// ============================================================

export async function fetchAllTrafficData(): Promise<TrafficSample[]> {
  const results: TrafficSample[] = [];

  resetQuota("tencent");
  console.log(`[TrafficProvider] Tencent driving: ${ARTERIAL_PAIRS.length} pairs`);
  for (const pair of ARTERIAL_PAIRS) {
    if (!consumeQuota("tencent", 1)) {
      console.warn("[TrafficProvider] Tencent quota exhausted");
      break;
    }
    const from = INTERSECTIONS.find((p) => p.name === pair.from);
    const to = INTERSECTIONS.find((p) => p.name === pair.to);
    if (!from || !to) continue;

    const route = await tencentDriving(from.lng, from.lat, to.lng, to.lat);
    if (!route) { refundQuota("tencent", 1); continue; }

    estimateAndPush(results, tencentEstimator, pair.to, to.road, {
      distanceMeters: route.distanceMeters,
      durationSeconds: route.durationSeconds,
      roadType: to.road,
    });
  }

  resetQuota("amap");
  console.log(`[TrafficProvider] 高德交通态势: ${INTERSECTIONS.length} 路口`);
  for (const ix of INTERSECTIONS) {
    if (results.some((r) => r.locationName === ix.name)) continue;
    if (!consumeQuota("amap", 1)) {
      console.warn("[TrafficProvider] 高德配额耗尽");
      break;
    }

    const traffic = await amapTrafficStatus(ix.lng, ix.lat);
    if (!traffic) { refundQuota("amap", 1); continue; }

    estimateAndPush(results, amapEstimator, ix.name, ix.road, {
      distanceMeters: 0,
      durationSeconds: 0,
      roadType: ix.road,
      sourceMeta: traffic.status,
    });
  }

  const tmcUncovered = INTERSECTIONS.filter(
    (ix) => !results.some((r) => r.locationName === ix.name)
  );
  if (tmcUncovered.length > 0 && quota.amap.used < quota.amap.daily) {
    console.log(`[TrafficProvider] 高德 TMC: ${tmcUncovered.length} 路口`);
    for (const ix of tmcUncovered) {
      if (!consumeQuota("amap", 1)) break;
      const nearest = INTERSECTIONS.find(
        (n) =>
          n.name !== ix.name &&
          results.some((r) => r.locationName === n.name)
      );
      if (!nearest) continue;

      const tmc = await amapTmcDriving(nearest.lng, nearest.lat, ix.lng, ix.lat);
      if (!tmc) { refundQuota("amap", 1); continue; }

      estimateAndPush(results, amapTmcEstimator, ix.name, ix.road, {
        distanceMeters: tmc.distanceMeters,
        durationSeconds: tmc.durationSeconds,
        roadType: ix.road,
        sourceMeta: tmc.tmcStepCount,
      });
    }
  }

  const uncovered = INTERSECTIONS.filter(
    (ix) => !results.some((r) => r.locationName === ix.name)
  );
  if (uncovered.length > 0) {
    resetQuota("baidu");
    console.log(`[TrafficProvider] 百度兜底: ${uncovered.length} 路口`);
    for (const ix of uncovered) {
      if (!consumeQuota("baidu", 1)) {
        console.warn("[TrafficProvider] 百度配额耗尽");
        break;
      }
      const nearest = INTERSECTIONS.find(
        (n) =>
          n.name !== ix.name &&
          results.some((r) => r.locationName === n.name)
      );
      if (!nearest) continue;

      const route = await baiduDriving(nearest.lng, nearest.lat, ix.lng, ix.lat);
      if (!route) { refundQuota("baidu", 1); continue; }

      estimateAndPush(results, baiduEstimator, ix.name, ix.road, {
        distanceMeters: route.distanceMeters,
        durationSeconds: route.durationSeconds,
        roadType: ix.road,
        sourceMeta: route.trafficCondition,
      });
    }
  }

  return results;
}

export function getQuotaStats() {
  return {
    tencent: { ...quota.tencent },
    amap: { ...quota.amap },
    baidu: { ...quota.baidu },
  };
}
