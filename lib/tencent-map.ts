/**
 *
 */

const TENCENT_MAP_KEY = process.env.TENCENT_MAP_KEY || "";
const TENCENT_BASE = "https://apis.map.qq.com/ws";

// ============================================================
// ============================================================

interface TencentApiBase { status: number; message?: string }

async function tencentFetch<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = `${TENCENT_BASE}${path}?key=${TENCENT_MAP_KEY}&${new URLSearchParams(params)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Tencent API ${res.status}`);
  const json: TencentApiBase & T = await res.json();
  if (json.status !== 0) {
    throw new Error(`Tencent API error: ${json.message} (code=${json.status})`);
  }
  return json;
}

function kmhToMs(kmh: number): number { return kmh * 1000 / 3600; }
function msToKmh(ms: number): number { return ms * 3600 / 1000; }

// ============================================================
// ============================================================

export interface RouteResult {
  fromName: string;
  toName: string;
  fromLat: number;
  fromLng: number;
  toLat: number;
  toLng: number;
  distanceMeters: number;
  durationSeconds: number;
  durationMinutes: number;
  avgSpeedKmh: number;
}

export interface DistanceMatrixResult {
  matrix: {
    fromName: string;
    toName: string;
    distanceMeters: number;
    durationSeconds: number;
    travelTimeAtLimitKmh: number;
  }[];
  queriedAt: string;
  source: "tencent_driving" | "fallback_osrm";
}

// ============================================================
// ============================================================

export interface DrivingRouteResponse {
  status: number;
  message: string;
  result: {
    routes: {
      distance: number;
      duration: number;
      steps: Array<{ instruction: string }>;
    }[];
  };
}

/**
 * @returns distanceMeters, durationSeconds
 */
export async function getDrivingRoute(
  fromLat: number, fromLng: number,
  toLat: number, toLng: number,
): Promise<{ distanceMeters: number; durationSeconds: number }> {
  const data = await tencentFetch<DrivingRouteResponse>("/direction/v1/driving", {
    from: `${fromLat},${fromLng}`,
    to: `${toLat},${toLng}`,
    output: "json",
  });
  const route = data.result.routes[0];
  return {
    distanceMeters: route.distance,
    durationSeconds: route.duration,
  };
}

// ============================================================
// ============================================================

export interface IntersectionPoint {
  name: string;
  latitude: number;   // GCJ-02
  longitude: number;  // GCJ-02
  speedLimitKmh?: number;
}

/**
 *
 */
export async function buildTravelTimeMatrix(
  points: IntersectionPoint[],
  speedLimitKmh: number = 50,
): Promise<DistanceMatrixResult> {
  const matrix: DistanceMatrixResult["matrix"] = [];
  const n = points.length;

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) continue;

      const from = points[i];
      const to = points[j];

      try {
        const route = await getDrivingRoute(
          from.latitude, from.longitude,
          to.latitude, to.longitude,
        );

        matrix.push({
          fromName: from.name,
          toName: to.name,
          distanceMeters: route.distanceMeters,
          durationSeconds: route.durationSeconds,
          travelTimeAtLimitKmh: Math.round(
            route.distanceMeters / kmhToMs(speedLimitKmh),
          ),
        });
      } catch (err) {
        console.warn(`[TencentMap] Route failed ${from.name} → ${to.name}: ${err}`);
        const dist = haversineDistance(from.latitude, from.longitude, to.latitude, to.longitude);
        const estDuration = Math.round(dist / kmhToMs(speedLimitKmh));
        matrix.push({
          fromName: from.name,
          toName: to.name,
          distanceMeters: Math.round(dist),
          durationSeconds: estDuration,
          travelTimeAtLimitKmh: estDuration,
        });
      }
    }
  }

  return {
    matrix,
    queriedAt: new Date().toISOString(),
    source: "tencent_driving",
  };
}

// ============================================================
// ============================================================

export interface GeocoderResponse {
  status: number;
  message: string;
  result: {
    location: { lat: number; lng: number };
    ad_info: { city: string; district: string };
  };
}

/**
 */
export async function geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const data = await tencentFetch<GeocoderResponse>("/geocoder/v1", {
      address,
      output: "json",
    });
    return data.result.location;
  } catch {
    return null;
  }
}

// ============================================================
// ============================================================

const EARTH_R = 6371000;

function haversineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ============================================================
// ============================================================

const PI = Math.PI;
const X_PI = PI * 3000 / 180;
const A = 6378245.0;
const EE = 0.00669342162296594323;

function transformLat(x: number, y: number): number {
  let ret = -100 + 2 * x + 3 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
  ret += (20 * Math.sin(6 * x * PI) + 20 * Math.sin(2 * x * PI)) * 2 / 3;
  ret += (20 * Math.sin(y * PI) + 40 * Math.sin(y / 3 * PI)) * 2 / 3;
  ret += (160 * Math.sin(y * PI / 12) + 320 * Math.sin(y * PI / 30)) / 3;
  return ret;
}

function transformLng(x: number, y: number): number {
  let ret = 300 + x + 2 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
  ret += (20 * Math.sin(6 * x * PI) + 20 * Math.sin(2 * x * PI)) * 2 / 3;
  ret += (20 * Math.sin(x * PI) + 40 * Math.sin(x / 3 * PI)) * 2 / 3;
  ret += (150 * Math.sin(x * PI / 12) + 300 * Math.sin(x * PI / 30)) / 3;
  return ret;
}

function outOfChina(lat: number, lng: number): boolean {
  return lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271;
}

/**
 */
export function bd09ToGcj02(bdLat: number, bdLng: number): { lat: number; lng: number } {
  const x = bdLng - 0.0065;
  const y = bdLat - 0.006;
  const z = Math.sqrt(x * x + y * y) - 0.00002 * Math.sin(y * X_PI);
  const theta = Math.atan2(y, x) - 0.000003 * Math.cos(x * X_PI);
  return {
    lng: z * Math.cos(theta),
    lat: z * Math.sin(theta),
  };
}

// ============================================================
// ============================================================

const TONGZHOU_POINTS: IntersectionPoint[] = [
  { name: "新华东街-中山大街",   latitude: 39.9024, longitude: 116.6575 },
  { name: "新华东街-玉桥中路",   latitude: 39.9010, longitude: 116.6620 },
  { name: "新华东街-运河大街",   latitude: 39.9000, longitude: 116.6670 },
  { name: "新华东街-滨河中路",   latitude: 39.8995, longitude: 116.6720 },
  { name: "中山大街-玉桥中路",   latitude: 39.8990, longitude: 116.6620 },
  { name: "中山大街-运河大街",   latitude: 39.8980, longitude: 116.6670 },
  { name: "运河大街-玉桥中路",   latitude: 39.8975, longitude: 116.6625 },
  { name: "运河大街-滨河中路",   latitude: 39.8970, longitude: 116.6710 },
  { name: "通胡大街-芙蓉西路",   latitude: 39.9060, longitude: 116.6650 },
  { name: "通胡大街-东六环辅路", latitude: 39.9055, longitude: 116.6800 },
];

/**
 */
const _cache: { matrix: DistanceMatrixResult | null; expire: number } = {
  matrix: null, expire: 0,
};

export async function getTongzhouTravelMatrix(): Promise<DistanceMatrixResult> {
  const now = Date.now();
  if (_cache.matrix && _cache.expire > now) {
    return _cache.matrix;
  }

  console.log("[TencentMap] Building Tongzhou travel time matrix via Tencent Driving API...");
  const result = await buildTravelTimeMatrix(TONGZHOU_POINTS);
  _cache.matrix = result;
  _cache.expire = now + 3600_000;
  return result;
}
