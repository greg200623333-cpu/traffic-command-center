
import type {
  TravelTimeRecord, CameraSnapshot, RadarDatum,
  UnifiedObservation, ISourceAdapter,
} from "./types";


function jitter(base: number, pct: number): number {
  return base * (1 + (Math.random() - 0.5) * 2 * pct);
}

function isPeakHour(h: number): boolean {
  return (h >= 7 && h <= 9) || (h >= 17 && h <= 19);
}


export class TencentMapAdapter implements ISourceAdapter {
  readonly sourceName = "tencent";

  async fetchTravelTimes(fromName: string, toName: string): Promise<TravelTimeRecord[]> {
    const baseDist = 500 + Math.random() * 1200;
    const freeFlowTime = Math.round(baseDist / 16.7); // 60km/h free flow
    const delay = isPeakHour(new Date().getHours()) ? jitter(180, 0.4) : jitter(30, 0.5);
    return [{
      source: "tencent",
      fromName,
      toName,
      distanceMeters: Math.round(baseDist),
      travelTimeSeconds: freeFlowTime + delay,
      timestamp: new Date().toISOString(),
      confidence: 90,
      delaySeconds: delay,
      speedKmh: Math.round(baseDist / (freeFlowTime + delay) * 3.6),
    }];
  }

  async fetchCameraFeeds(_name: string): Promise<CameraSnapshot[]> { return []; }
  async fetchRadarData(_name: string): Promise<RadarDatum[]> { return []; }
  async healthCheck(): Promise<boolean> { return true; }
}


export class BaiduMapAdapter implements ISourceAdapter {
  readonly sourceName = "baidu";

  async fetchTravelTimes(fromName: string, toName: string): Promise<TravelTimeRecord[]> {
    const baseDist = 500 + Math.random() * 1200;
    const freeFlowTime = Math.round(baseDist / 16.7);
    const delay = isPeakHour(new Date().getHours()) ? jitter(369, 0.3) : jitter(60, 0.4);
    return [{
      source: "baidu",
      fromName,
      toName,
      distanceMeters: Math.round(baseDist),
      travelTimeSeconds: freeFlowTime + delay,
      timestamp: new Date().toISOString(),
      confidence: 85,
      delaySeconds: delay,
      speedKmh: Math.round(baseDist / (freeFlowTime + delay) * 3.6),
    }];
  }

  async fetchCameraFeeds(_name: string): Promise<CameraSnapshot[]> { return []; }
  async fetchRadarData(_name: string): Promise<RadarDatum[]> { return []; }
  async healthCheck(): Promise<boolean> { return true; }
}


export class AmapTrafficAdapter implements ISourceAdapter {
  readonly sourceName = "amap";

  async fetchTravelTimes(fromName: string, toName: string): Promise<TravelTimeRecord[]> {
    const baseDist = 500 + Math.random() * 1200;
    const freeFlowTime = Math.round(baseDist / 16.7);
    const congestionLevel = isPeakHour(new Date().getHours()) ? jitter(2.5, 0.3) : jitter(1.2, 0.2);
    const actualTime = Math.round(freeFlowTime * congestionLevel);
    return [{
      source: "amap",
      fromName,
      toName,
      distanceMeters: Math.round(baseDist),
      travelTimeSeconds: actualTime,
      timestamp: new Date().toISOString(),
      confidence: 80,
      delaySeconds: actualTime - freeFlowTime,
      speedKmh: Math.round(baseDist / actualTime * 3.6),
    }];
  }

  async fetchCameraFeeds(_name: string): Promise<CameraSnapshot[]> { return []; }
  async fetchRadarData(_name: string): Promise<RadarDatum[]> { return []; }
  async healthCheck(): Promise<boolean> { return true; }
}


export class RtspCameraAdapter implements ISourceAdapter {
  readonly sourceName = "rtsp_camera";

  async fetchTravelTimes(_a: string, _b: string): Promise<TravelTimeRecord[]> { return []; }

  async fetchCameraFeeds(intersectionName: string): Promise<CameraSnapshot[]> {
    const h = new Date().getHours();
    const baseQueue = isPeakHour(h) ? 80 : 20;
    return [{
      source: "rtsp_camera",
      cameraId: `CAM_${intersectionName.replace(/[^a-zA-Z0-9一-鿿]/g, "_")}_01`,
      location: intersectionName,
      timestamp: new Date().toISOString(),
      queueLengthEstimate: Math.round(jitter(baseQueue, 0.3)),
      vehicleCount: Math.round(jitter(baseQueue * 2, 0.25)),
      snapshotUrl: "https://placehold.co/640x360/111/333?text=RTSP+Snapshot+" + encodeURIComponent(intersectionName.slice(0, 6)),
    }];
  }

  async fetchRadarData(_name: string): Promise<RadarDatum[]> { return []; }
  async healthCheck(): Promise<boolean> { return true; }
}


export class RadarLoopAdapter implements ISourceAdapter {
  readonly sourceName = "radar";

  async fetchTravelTimes(_a: string, _b: string): Promise<TravelTimeRecord[]> { return []; }
  async fetchCameraFeeds(_name: string): Promise<CameraSnapshot[]> { return []; }

  async fetchRadarData(intersectionName: string): Promise<RadarDatum[]> {
    const h = new Date().getHours();
    const isPeak = isPeakHour(h);
    return [0, 1].map((i) => ({
      source: "radar" as const,
      sensorId: `RDR_${intersectionName.replace(/[^a-zA-Z0-9]/g, "_")}_${i}`,
      location: intersectionName,
      timestamp: new Date().toISOString(),
      speedKmh: Math.round(jitter(isPeak ? 15 : 45, 0.2)),
      occupancyPct: Math.round(jitter(isPeak ? 70 : 15, 0.3)),
      flowRate: Math.round(jitter(isPeak ? 1200 : 350, 0.25)),
      heading: i === 0 ? "inbound" as const : "outbound" as const,
    }));
  }

  async healthCheck(): Promise<boolean> { return true; }
}


export class DataFusionEngine {
  private adapters: ISourceAdapter[];

  constructor() {
    this.adapters = [
      new TencentMapAdapter(),
      new BaiduMapAdapter(),
      new AmapTrafficAdapter(),
      new RtspCameraAdapter(),
      new RadarLoopAdapter(),
    ];
  }

  async observeIntersection(intersectionName: string, adjacentNames: string[]): Promise<UnifiedObservation> {
    const travelTimePromises = adjacentNames.flatMap((adj) =>
      this.adapters.map((a) => a.fetchTravelTimes(intersectionName, adj).catch(() => []))
    );
    const cameraPromises = this.adapters.map((a) => a.fetchCameraFeeds(intersectionName).catch(() => []));
    const radarPromises = this.adapters.map((a) => a.fetchRadarData(intersectionName).catch(() => []));

    const [travelTimeArrays, cameraArrays, radarArrays] = await Promise.all([
      Promise.all(travelTimePromises),
      Promise.all(cameraPromises),
      Promise.all(radarPromises),
    ]);

    const travelTimes = travelTimeArrays.flat();
    const cameraSnapshots = cameraArrays.flat();
    const radarData = radarArrays.flat();

    if (travelTimes.length > 0) {
      const weightedDelay = travelTimes.reduce((sum, t) => sum + (t.delaySeconds || 0) * t.confidence, 0);
      const totalConf = travelTimes.reduce((sum, t) => sum + t.confidence, 0);
      const fusedDelay = totalConf > 0 ? Math.round(weightedDelay / totalConf) : 0;

      return {
        id: `obs_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        intersectionName,
        timestamp: new Date().toISOString(),
        travelTimes,
        cameraSnapshots,
        radarData,
        fusedDelayEstimate: fusedDelay,
        confidence: Math.round(totalConf / travelTimes.length),
      };
    }

    return {
      id: `obs_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      intersectionName,
      timestamp: new Date().toISOString(),
      travelTimes: [],
      cameraSnapshots,
      radarData,
      fusedDelayEstimate: 0,
      confidence: 0,
    };
  }
}

export const fusionEngine = new DataFusionEngine();
