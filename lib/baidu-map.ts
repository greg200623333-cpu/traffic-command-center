/**
 * Key: aU31xxlSGjFm1Tsr8kafT9JoSLudpj9o
 *
 *
 */

import { bd09ToGcj02 } from "./tencent-map";

// ============================================================
// ============================================================

const PI = Math.PI;
const X_PI = PI * 3000 / 180;

function gcj02ToBd09(gcjLat: number, gcjLng: number): [number, number] {
  const x = gcjLng;
  const y = gcjLat;
  const z = Math.sqrt(x * x + y * y) + 0.00002 * Math.sin(y * X_PI);
  const theta = Math.atan2(y, x) - 0.000003 * Math.cos(x * X_PI);
  return [z * Math.sin(theta), z * Math.cos(theta)];
}

// ============================================================
// ============================================================

const BAIDU_AK = process.env.BAIDU_MAP_AK || "";
const BAIDU_BASE = "https://api.map.baidu.com";

// ============================================================
// ============================================================

interface BaiduApiBase { status: number; message?: string; msg?: string }

async function baiduFetch<T>(path: string, params: Record<string, string>): Promise<T> {
  const allParams = { ...params, ak: BAIDU_AK, output: "json" };
  const url = `${BAIDU_BASE}${path}?${new URLSearchParams(allParams)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Baidu API ${res.status}`);
  const json: BaiduApiBase & T = await res.json();
  if (json.status !== 0) {
    throw new Error(`Baidu API error: ${json.message || json.msg} (code=${json.status})`);
  }
  return json;
}

// ============================================================
// ============================================================

export interface BaiduRouteResult {
  fromName: string;
  toName: string;
  fromGcjLat: number;
  fromGcjLng: number;
  toGcjLat: number;
  toGcjLng: number;
  distanceMeters: number;
  durationSeconds: number;
  distanceBd09: number;
  steps: number;
}

export interface BaiduGeocoderResult {
  address: string;
  precise: number;
  confidence: number;
  level: string;
  location: { lat: number; lng: number };
}

// ============================================================
// ============================================================

interface BaiduDirectionResponse {
  status: number;
  message: string;
  result: {
    routes: Array<{
      distance: number;
      duration: number;
      steps: Array<{ instruction: string }>;
    }>;
  };
}

/**
 *
 */
export async function getBaiduDrivingRoute(
  gcjLat1: number, gcjLng1: number,
  gcjLat2: number, gcjLng2: number,
): Promise<{ distanceMeters: number; durationSeconds: number; steps: number }> {
  const [bdLat1, bdLng1] = gcj02ToBd09(gcjLat1, gcjLng1);
  const [bdLat2, bdLng2] = gcj02ToBd09(gcjLat2, gcjLng2);

  const data = await baiduFetch<BaiduDirectionResponse>("/direction/v1", {
    mode: "driving",
    origin: `${bdLat1},${bdLng1}`,
    destination: `${bdLat2},${bdLng2}`,
    origin_region: "北京",
    destination_region: "北京",
  });

  const route = data.result.routes[0];
  return {
    distanceMeters: route.distance,
    durationSeconds: route.duration,
    steps: route.steps.length,
  };
}

// ============================================================
// ============================================================

interface BaiduGeocoderResponse {
  status: number;
  result: {
    location: { lng: number; lat: number }; // BD-09
    precise: number;
    confidence: number;
    comprehension: number;
    level: string;
  };
}

/**
 */
export async function baiduGeocode(
  address: string,
  city: string = "北京",
): Promise<BaiduGeocoderResult | null> {
  try {
    const data = await baiduFetch<BaiduGeocoderResponse>("/geocoding/v3", {
      address,
      city,
    });

    const { lat: bdLat, lng: bdLng } = data.result.location;
    const { lat: gcjLat, lng: gcjLng } = bd09ToGcj02(bdLat, bdLng);

    return {
      address,
      precise: data.result.precise,
      confidence: data.result.confidence,
      level: data.result.level,
      location: { lat: gcjLat, lng: gcjLng },
    };
  } catch {
    return null;
  }
}

// ============================================================
// ============================================================

interface BaiduPlaceResponse {
  status: number;
  results: Array<{
    name: string;
    address: string;
    location: { lat: number; lng: number };
    telephone?: string;
  }>;
}

/**
 */
export async function baiduPlaceSearch(
  keyword: string,
  gcjLat: number, gcjLng: number,
  radius: number = 1000,
): Promise<BaiduGeocoderResult["location"][]> {
  try {
    const [bdLat, bdLng] = gcj02ToBd09(gcjLat, gcjLng);
    const data = await baiduFetch<BaiduPlaceResponse>("/place/v2/search", {
      query: keyword,
      location: `${bdLat},${bdLng}`,
      radius: String(radius),
      scope: "1",
      page_size: "5",
    });

    return data.results.map((r) => {
      const { lat, lng } = bd09ToGcj02(r.location.lat, r.location.lng);
      return { lat, lng };
    });
  } catch {
    return [];
  }
}

// ============================================================
// ============================================================

export interface IntersectionPoint {
  name: string;
  latitude: number;   // GCJ-02
  longitude: number;  // GCJ-02
}

export interface ComparisonResult {
  fromName: string;
  toName: string;
  tencentDistance: number;
  baiduDistance: number;
  tencentFreeflowSeconds: number;
  baiduDurationSeconds: number;
  intersectionDelaySeconds: number;
}

/**
 */
export async function compareTencentVsBaidu(
  from: IntersectionPoint,
  to: IntersectionPoint,
): Promise<ComparisonResult> {
  const tencentKey = process.env.TENCENT_MAP_KEY || "";
  const tencentUrl = `https://apis.map.qq.com/ws/direction/v1/driving?from=${from.latitude},${from.longitude}&to=${to.latitude},${to.longitude}&key=${tencentKey}`;
  let tencentDist = 0, tencentTime = 0;
  try {
    const r = await fetch(tencentUrl).then((r) => r.json());
    tencentDist = r?.result?.routes?.[0]?.distance ?? 0;
    tencentTime = r?.result?.routes?.[0]?.duration ?? 0;
  } catch {}

  let baiduDist = 0, baiduDur = 0;
  try {
    const r = await getBaiduDrivingRoute(from.latitude, from.longitude, to.latitude, to.longitude);
    baiduDist = r.distanceMeters;
    baiduDur = r.durationSeconds;
  } catch {}

  return {
    fromName: from.name,
    toName: to.name,
    tencentDistance: tencentDist,
    baiduDistance: baiduDist,
    tencentFreeflowSeconds: tencentTime,
    baiduDurationSeconds: baiduDur,
    intersectionDelaySeconds: Math.max(0, baiduDur - tencentTime),
  };
}
