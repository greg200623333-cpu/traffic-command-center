import type { FlowEstimator, EstimationInput, EstimationOutput } from "./types";
import { calcCongestionIndex } from "./congestion";

/**
 *
 *
 */
export const baiduEstimator: FlowEstimator = {
  name: "baidu_fallback",

  estimate(input: EstimationInput): EstimationOutput {
    const avgSpeed =
      input.durationSeconds > 0
        ? (input.distanceMeters / input.durationSeconds) * 3.6
        : 35;

    const tc = input.sourceMeta ?? 1;
    const baseOccupancy =
      tc === 0 ? 8 : tc === 1 ? 30 : tc === 2 ? 55 : 75;

    const baseCapacity = input.roadType === "arterial" ? 4500 : 2500;
    const flowRate = Math.round(
      baseCapacity * Math.min(1, avgSpeed / 60) * (0.8 + Math.random() * 0.4)
    );

    const occupancyPct = Math.round(
      (baseOccupancy + (Math.random() - 0.5) * 8) * 10
    ) / 10;

    return {
      flowRate,
      speedKmh: Math.round(avgSpeed * 10) / 10,
      occupancyPct,
      congestionIndex: calcCongestionIndex(avgSpeed, occupancyPct),
    };
  },
};
