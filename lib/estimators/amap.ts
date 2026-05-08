import type { FlowEstimator, EstimationInput, EstimationOutput } from "./types";
import { calcCongestionIndex } from "./congestion";

/**
 *
 *
 */
export const amapEstimator: FlowEstimator = {
  name: "amap_traffic",

  estimate(input: EstimationInput): EstimationOutput {
    const status = input.sourceMeta ?? 2;

    const metrics: Record<number, { speed: number; occupancy: number }> = {
      1: { speed: 48 + Math.random() * 10, occupancy: 4 + Math.random() * 10 },
      2: { speed: 22 + Math.random() * 12, occupancy: 25 + Math.random() * 20 },
      3: { speed: 6 + Math.random() * 10, occupancy: 55 + Math.random() * 30 },
    };

    const m = metrics[status] ?? metrics[2];
    const baseCapacity = input.roadType === "arterial" ? 4500 : 2500;

    const statusRatio =
      status === 1 ? 0.5 : status === 2 ? 0.8 : 0.95;

    const flowRate = Math.round(
      baseCapacity * statusRatio * (0.85 + Math.random() * 0.3)
    );

    return {
      flowRate,
      speedKmh: Math.round(m.speed * 10) / 10,
      occupancyPct: Math.round(m.occupancy * 10) / 10,
      congestionIndex: calcCongestionIndex(m.speed, m.occupancy),
    };
  },
};
