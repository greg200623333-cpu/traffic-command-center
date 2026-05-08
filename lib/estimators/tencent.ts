import type { FlowEstimator, EstimationInput, EstimationOutput } from "./types";
import { calcCongestionIndex } from "./congestion";

/**
 *
 */
export const tencentEstimator: FlowEstimator = {
  name: "tencent_driving",

  estimate(input: EstimationInput): EstimationOutput {
    const avgSpeed =
      input.durationSeconds > 0
        ? (input.distanceMeters / input.durationSeconds) * 3.6
        : 45;

    const baseOccupancy =
      avgSpeed > 50 ? 8 : avgSpeed > 30 ? 25 : 50;

    const baseCapacity = input.roadType === "arterial" ? 4500 : 2500;
    const speedRatio = Math.min(1, avgSpeed / 60);
    const flowRate = Math.round(
      baseCapacity * speedRatio * (0.8 + Math.random() * 0.4)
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
