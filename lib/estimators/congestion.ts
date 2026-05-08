/**
 *
 *   lib/traffic-provider.ts, lib/amap.ts, lib/mock-engine.ts,
 *
 */
export function calcCongestionIndex(speedKmh: number, occupancyPct: number): number {
  const speedScore = Math.max(0, 1 - speedKmh / 60) * 50;
  const occScore = (occupancyPct / 100) * 50;
  return Math.round(speedScore + occScore);
}
