import { findAdjacentPairs, TONGZHOU_INTERSECTIONS, TONGZHOU_SEGMENTS, AdjacentPair } from "./topology";
import type { SignalTimingPlan } from "./types";

export interface CoordinatedPlan {
  intersectionName: string;
  originalCycle: number;
  originalOffset: number;
  adjustedOffset: number;
  adjustedCycle: number;
  coordPhaseIndex: number;
  greenSplitScaleFactor: number;
  greenSecondsInteger: number[];
  coordinatedWith: string[];
  reason: string;
}

export interface RegionalCoordinationResult {
  plans: CoordinatedPlan[];
  summary: {
    totalIntersections: number;
    coordinatedPairs: number;
    averageCycleAdjustment: number;
    estimatedImprovementPct: number;
  };
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

function roundSplitsToIntegers(floatSplits: number[], cycle: number): number[] {
  const raw = floatSplits.map((s) => s * cycle);
  let ints = raw.map(Math.floor);
  let remaining = cycle - ints.reduce((a, b) => a + b, 0);
  const remainders = raw.map((v, i) => ({ idx: i, frac: v - Math.floor(v) }));
  remainders.sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < remaining; i++) {
    ints[remainders[i % remainders.length].idx]++;
  }
  return ints;
}

function checkPhaseConflict(
  planA: SignalTimingPlan,
  planB: SignalTimingPlan,
  travelTimeSeconds: number
): {
  hasConflict: boolean;
  commonCycle: number;
  recommendedOffsetB: number;
  scaleFactorA: number;
  scaleFactorB: number;
} {
  const ca = planA.cycleSeconds;
  const cb = planB.cycleSeconds;
  const offsetA = planA.phaseOffsets[0] || 0;
  const offsetB = planB.phaseOffsets?.[0] ?? 0;

  const commonBase = gcd(ca, cb);
  const commonCycle = Math.min(180, Math.max(60, Math.round((ca + cb) / 2 / commonBase) * commonBase));

  const scaleFactorA = commonCycle / ca;
  const scaleFactorB = commonCycle / cb;

  const targetOffsetB = (offsetA + travelTimeSeconds) % commonCycle;
  const diff = Math.abs(offsetB - targetOffsetB) % commonCycle;
  const normalizedDiff = Math.min(diff, commonCycle - diff);
  const hasConflict = normalizedDiff > 15;

  return {
    hasConflict,
    commonCycle,
    recommendedOffsetB: Math.round(targetOffsetB),
    scaleFactorA: Number(scaleFactorA.toFixed(3)),
    scaleFactorB: Number(scaleFactorB.toFixed(3)),
  };
}

export function coordinateAdjacentIntersections(
  plans: SignalTimingPlan[]
): RegionalCoordinationResult {
  if (!plans.length) {
    return { plans: [], summary: { totalIntersections: 0, coordinatedPairs: 0, averageCycleAdjustment: 0, estimatedImprovementPct: 0 } };
  }
  const pairs = findAdjacentPairs(TONGZHOU_SEGMENTS);
  const planMap = new Map(plans.map((p) => [p.intersectionId, p]));

  const coordinated: CoordinatedPlan[] = [];
  const coordinatedSet = new Set<string>();
  let pairCount = 0;

  for (const pair of pairs) {
    const planA = planMap.get(pair.intersectionA);
    const planB = planMap.get(pair.intersectionB);
    if (!planA || !planB) continue;

    const { hasConflict, commonCycle, recommendedOffsetB, scaleFactorA, scaleFactorB } =
      checkPhaseConflict(planA, planB, pair.travelTimeSeconds);

    if (hasConflict) {
      const key = [pair.intersectionA, pair.intersectionB].sort().join("||");
      if (coordinatedSet.has(key)) continue;
      coordinatedSet.add(key);
      pairCount++;

      const splitsA = planA.greenSplits;
      const splitsB = planB.greenSplits;

      const scaledSplitsA = splitsA.map((s) => s * scaleFactorA);
      const integerGreensA = roundSplitsToIntegers(scaledSplitsA, commonCycle);
      const scaledSplitsB = splitsB.map((s) => s * scaleFactorB);
      const integerGreensB = roundSplitsToIntegers(scaledSplitsB, commonCycle);

      coordinated.push({
        intersectionName: pair.intersectionA,
        originalCycle: planA.cycleSeconds,
        originalOffset: planA.phaseOffsets[0] || 0,
        adjustedOffset: planA.phaseOffsets[0] || 0,
        adjustedCycle: commonCycle,
        coordPhaseIndex: 0,
        greenSplitScaleFactor: scaleFactorA,
        greenSecondsInteger: integerGreensA,
        coordinatedWith: [pair.intersectionB],
        reason: `与 ${pair.intersectionB} 协调: 周期 ${planA.cycleSeconds}s→${commonCycle}s (x${scaleFactorA.toFixed(2)}), 绿灯=[${integerGreensA.join(",")}]`,
      });

      coordinated.push({
        intersectionName: pair.intersectionB,
        originalCycle: planB.cycleSeconds,
        originalOffset: planB.phaseOffsets[0] || 0,
        adjustedOffset: recommendedOffsetB,
        adjustedCycle: commonCycle,
        coordPhaseIndex: 0,
        greenSplitScaleFactor: scaleFactorB,
        greenSecondsInteger: integerGreensB,
        coordinatedWith: [pair.intersectionA],
        reason: `与 ${pair.intersectionA} 协调: 周期 ${planB.cycleSeconds}s→${commonCycle}s (x${scaleFactorB.toFixed(2)}), 偏移 ${planB.phaseOffsets[0] || 0}s→${recommendedOffsetB}s, 绿灯=[${integerGreensB.join(",")}]`,
      });
    }
  }

  const avgCycleAdj = coordinated.length > 0
    ? Math.round(coordinated.reduce((s, p) => s + p.adjustedCycle - p.originalCycle, 0) / coordinated.length)
    : 0;

  return {
    plans: coordinated,
    summary: {
      totalIntersections: plans.length,
      coordinatedPairs: pairCount,
      averageCycleAdjustment: avgCycleAdj,
      estimatedImprovementPct: Math.min(15, pairCount * 3),
    },
  };
}
