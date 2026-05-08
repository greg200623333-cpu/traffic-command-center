
export interface TravelTimeRecord {
  source: "tencent" | "baidu" | "amap" | "rtsp_camera" | "radar" | "loop_detector";
  fromName: string;
  toName: string;
  distanceMeters: number;
  travelTimeSeconds: number;
  timestamp: string;
  confidence: number;
  delaySeconds?: number;
  speedKmh?: number;
}

export interface CameraSnapshot {
  source: "rtsp_camera";
  cameraId: string;
  location: string;
  timestamp: string;
  queueLengthEstimate: number;
  vehicleCount: number;
  snapshotUrl: string;
}

export interface RadarDatum {
  source: "radar";
  sensorId: string;
  location: string;
  timestamp: string;
  speedKmh: number;
  occupancyPct: number;
  flowRate: number;
  heading: "inbound" | "outbound";
}

export interface UnifiedObservation {
  id: string;
  intersectionName: string;
  timestamp: string;
  travelTimes: TravelTimeRecord[];
  cameraSnapshots: CameraSnapshot[];
  radarData: RadarDatum[];
  fusedDelayEstimate: number;
  confidence: number;
}

export interface ISourceAdapter {
  readonly sourceName: string;
  fetchTravelTimes(fromName: string, toName: string): Promise<TravelTimeRecord[]>;
  fetchCameraFeeds(intersectionName: string): Promise<CameraSnapshot[]>;
  fetchRadarData(intersectionName: string): Promise<RadarDatum[]>;
  healthCheck(): Promise<boolean>;
}
