export interface EstimationInput {
  distanceMeters: number;
  durationSeconds: number;
  roadType: "arterial" | "secondary";
  sourceMeta?: number;
}

export interface EstimationOutput {
  flowRate: number;
  speedKmh: number;
  occupancyPct: number;
  congestionIndex: number;
}

export interface FlowEstimator {
  readonly name: string;
  estimate(input: EstimationInput): EstimationOutput;
}
