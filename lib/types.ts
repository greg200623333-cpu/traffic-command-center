export interface DiagnosisReport {
  id: string;
  timestamp: string;
  location: string;
  confidence: number;
  rootCause: RootCauseItem[];
  interventions: InterventionItem[];
  severity: "clear" | "congested" | "paralyzed";
  esgMetrics?: ESGMetrics;
}

export const LLM_SEVERITY_MAP: Record<string, DiagnosisReport["severity"]> = {
  LOW: "clear",
  MEDIUM: "congested",
  HIGH: "paralyzed",
} as const;

export interface RootCauseItem {
  id: string;
  description: string;
  category: "vehicle_violation" | "signal_timing" | "road_capacity" | "pedestrian" | "weather";
  locationHint?: string;
  
  bbox?: [number, number, number, number];
}

export interface InterventionItem {
  id: string;
  tactic: string;
  priority: "immediate" | "high" | "medium" | "low";
  estimatedImpact: string;
  assignedUnit?: string;
  
  estimatedClearanceTime?: string;
  
  secondaryRisk?: string;
  
  resourceAllocation?: string[];
}

export interface DashboardMetric {
  label: string;
  value: number;
  unit: string;
  trend: "up" | "down" | "stable";
  trendValue: number;
  status: "clear" | "congested" | "paralyzed";
}

export type AnalysisPhase = "idle" | "uploading" | "scanning" | "analyzing" | "complete" | "error";

export interface ExifMeta {
  dateTimeOriginal?: string;
  latitude?: number;
  longitude?: number;
}

export interface OpenAPIDiagnoseRequest {
  
  imageUrl?: string;
  
  imageBase64?: string;
  
  exifMeta?: ExifMeta;
  
  location?: string;
}

export interface OpenAPIResponse<T = unknown> {
  code: number;
  msg: string;
  data: T | null;
}

export interface OpenAPIDiagnoseData {
  diagnosticId: string;
  rootCause: string;
  intervention: string;
  confidence: number;
  severity: "LOW" | "MEDIUM" | "HIGH";
  estimatedClearanceTime: string;
  secondaryRisk: string;
  resourceAllocation: string[];
  bbox: [number, number, number, number];
  createdAt: string;
}

export interface ApiKeyRecord {
  id: string;
  key: string;
  agency_name: string;
  status: "active" | "revoked";
  engine_scope: "turbo" | "pro";
  created_at: string;
}

export type DispatchStatus = "PENDING" | "DISPATCHED" | "EN_ROUTE" | "RESOLVED";

export interface DispatchOrder {
  id: string;
  diagnostic_id: string;
  tactic_selected: string;
  status: DispatchStatus;
  created_at: string;
  updated_at: string;
}

export interface ESGMetrics {
  affectedVehicles: number;
  delayMinutes: number;
  estimatedCarbonKg: number;
  estimatedSavingsYuan: number;
}

// ============================================================
// ============================================================

export interface SignalPhase {
  phaseId: string;
  name: string;
  greenSeconds: number;
  yellowSeconds: number;
  redClearSeconds: number;
  minGreen: number;
  maxGreen: number;
}

export interface SignalTimingPlan {
  id: string;
  diagnosticId: string | null;
  intersectionId: string;
  cycleSeconds: number;
  phases: SignalPhase[];
  phaseOffsets: number[];
  greenSplits: number[];
  planType: "single" | "arterial" | "regional";
  rawParams: Record<string, unknown> | null;
  createdAt: string;
}

export interface TrafficFlowRecord {
  id: string;
  location: string;
  flowRate: number;
  speedKmh: number;
  occupancyPct: number;
  congestionIndex: number;
  source: string;
  recordedAt: string;
}

export interface Intersection {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  roadClass: "arterial" | "secondary" | "branch";
}

export interface RoadSegment {
  id: string;
  fromIntersectionId: string;
  toIntersectionId: string;
  distanceMeters: number;
  lanes: number;
  speedLimitKmh: number;
}

export type ScenarioType =
  | "peak_hour_morning"
  | "peak_hour_evening"
  | "accident"
  | "weather_adverse"
  | "vip_convoy"
  | "ambulance_priority";

export interface ScenarioConfig {
  id: string;
  scenarioType: ScenarioType;
  cycleModifier: number;
  splitModifier: number;
  priorityLevel: number;
  description: string | null;
  configJson: Record<string, unknown> | null;
}

export interface GreenWaveCorridor {
  id: string;
  corridorName: string;
  intersectionIds: string[];
  direction: "inbound" | "outbound" | "bidirectional";
  offsetsSeconds: number[] | null;
  commonCycle: number | null;
  bandwidthPct: number | null;
  bandwidthMeters: number | null;
  createdAt: string;
}

export interface PriorityEvent {
  id: string;
  vehicleType: "ambulance" | "fire" | "police" | "vip_convoy";
  vehicleId: string | null;
  routeIntersectionIds: string[];
  triggeredSignals: Record<string, unknown> | null;
  status: "active" | "completed" | "cancelled";
  createdAt: string;
  completedAt: string | null;
}

export interface GreenWaveInput {
  corridorName: string;
  intersections: {
    id: string;
    name: string;
    distanceToNext: number;
    currentCycle: number;
    currentOffset: number;
  }[];
  targetSpeedKmh: number;
  direction: "inbound" | "outbound" | "bidirectional";
}

export interface GreenWaveOutput {
  commonCycle: number;
  optimizedOffsets: number[];
  bandwidthPct: number;
  bandwidthMeters: number;
}

export interface GB20999Message {
  intersectionId: number;
  planId: number;
  cycleTime: number;
  phases: {
    phaseId: number;
    greenTime: number;
    yellowTime: number;
    redClearTime: number;
  }[];
  timestamp: string;
}

export type ScenarioScript = "morning_peak" | "evening_peak" | "rainy_day" | "accident_injection" | "vip_convoy";

export interface SimulatorCommand {
  script: ScenarioScript;
  params?: {
    route?: string[];
    duration?: number;
    intensity?: number;
  };
}
