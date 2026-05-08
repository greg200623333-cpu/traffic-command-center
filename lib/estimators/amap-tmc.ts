import type { FlowEstimator, EstimationInput, EstimationOutput } from "./types";
import { calcCongestionIndex } from "./congestion";

/**
 *
 *
 */
export const amapTmcEstimator: FlowEstimator = {
  name: "amap_tmc",

  estimate(input: EstimationInput): EstimationOutput {
    const avgSpeed =
      input.durationSeconds > 0
        ? (input.distanceMeters / input.durationSeconds) * 3.6
        : 45;

    const tmcStepCount = input.sourceMeta ?? 1;
    const isPreciseOccupancy = tmcStepCount >= 3;

    const baseOccupancy = isPreciseOccupancy
      ?
        avgSpeed > 55 ? 5 : avgSpeed > 40 ? 12 : avgSpeed > 25 ? 28 : avgSpeed > 15 ? 45 : 65
      :
        avgSpeed > 50 ? 8 : avgSpeed > 30 ? 25 : 50;

    const baseCapacity = input.roadType === "arterial" ? 4500 : 2500;
    const speedRatio = Math.min(1, avgSpeed / 60);

    const jitter = isPreciseOccupancy
      ? 0.9 + Math.random() * 0.2
      : 0.8 + Math.random() * 0.4;

    const flowRate = Math.round(baseCapacity * speedRatio * jitter);

    const occupancyJitter = isPreciseOccupancy ? 4 : 8;
    const occupancyPct =
      Math.round(
        (baseOccupancy + (Math.random() - 0.5) * occupancyJitter) * 10
      ) / 10;

    return {
      flowRate,
      speedKmh: Math.round(avgSpeed * 10) / 10,
      occupancyPct,
      congestionIndex: calcCongestionIndex(avgSpeed, occupancyPct),
    };
  },
};
