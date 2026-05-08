
import type { ESGMetrics } from "./types";

/**
 *
 *   hours = delayMinutes / 60
 */
export function calculateESGMetrics(
  rootCauseCount: number,
  delayMinutes: number,
  vehiclesPerCause = 15
): ESGMetrics {
  const affectedVehicles = Math.max(1, rootCauseCount * vehiclesPerCause);
  const hours = delayMinutes / 60;
  const estimatedCarbonKg = Number((affectedVehicles * hours * 0.8).toFixed(2));
  const estimatedSavingsYuan =
    Math.round((affectedVehicles * hours * 50 * 1.2) / 100) * 100;

  return {
    affectedVehicles,
    delayMinutes,
    estimatedCarbonKg,
    estimatedSavingsYuan,
  };
}

/**
 *
 */
export function estimateESGFromLLM(
  estimatedClearanceTime?: string | null,
  rootCauseCount = 1,
  vehiclesPerCause = 15
): ESGMetrics {
  const delayMinutes = parseDelayMinutes(estimatedClearanceTime);
  return calculateESGMetrics(rootCauseCount, delayMinutes, vehiclesPerCause);
}

/**
 */
export function parseDelayMinutes(timeStr?: string | null): number {
  if (!timeStr || typeof timeStr !== "string") return 10;
  const match = timeStr.match(/(\d+(?:\.\d+)?)/);
  if (!match) return 10;
  const num = Number(match[1]);
  return Number.isFinite(num) && num > 0 ? num : 10;
}

export const SEVERITY_LABEL_MAP = {
  LOW: "轻微",
  MEDIUM: "中等",
  HIGH: "严重",
} as const;
