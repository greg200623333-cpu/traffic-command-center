import { SignalPhase, SignalTimingPlan } from "./types";

export interface WebsterInput {
  intersectionId: string;
  phases: {
    phaseId: string;
    name: string;
    criticalFlow: number;
    saturationFlow: number;
    minGreen: number;
    maxGreen: number;
  }[];
}

export interface WebsterOutput {
  intersectionId: string;
  cycleSeconds: number;
  phases: {
    phaseId: string;
    name: string;
    greenSeconds: number;
    yellowSeconds: number;
    redClearSeconds: number;
    split: number;
  }[];
  totalLostTime: number;
  intersectionY: number;
}

const LOST_TIME_PER_PHASE = 3;
const YELLOW_TIME = 3;
const RED_CLEAR_TIME = 2;

export function websterTiming(input: WebsterInput): WebsterOutput {
  const n = input.phases.length;
  if (n === 0) {
    return { intersectionId: input.intersectionId, cycleSeconds: 60, phases: [], totalLostTime: 0, intersectionY: 0 };
  }
  const totalLostTime = n * LOST_TIME_PER_PHASE;

  const yValues = input.phases.map((p) => {
    const sf = Math.max(1, p.saturationFlow);
    return Math.min(p.criticalFlow / sf, 0.95);
  });
  const Y = yValues.reduce((s, y) => s + y, 0);

  if (Y >= 1.0) {
    const maxCycle = Math.max(...input.phases.map((p) => p.maxGreen)) * n + totalLostTime;
    return buildOutput(input, Math.min(180, maxCycle), yValues, totalLostTime, Y);
  }

  const optimalCycle = Math.round((1.5 * totalLostTime + 5) / (1 - Y));
  const minCycle = Math.max(30, input.phases.reduce((s, p) => s + p.minGreen, 0) + totalLostTime);
  const maxCycle = Math.min(180, input.phases.reduce((s, p) => s + p.maxGreen, 0) + totalLostTime);
  const cycle = Math.max(minCycle, Math.min(maxCycle, optimalCycle));

  return buildOutput(input, cycle, yValues, totalLostTime, Y);
}

function buildOutput(input: WebsterInput, cycle: number, yValues: number[], totalLostTime: number, Y: number): WebsterOutput {
  const availableGreen = cycle - totalLostTime;
  const totalY = yValues.reduce((s, y) => s + y, 0);

  const phases = input.phases.map((p, i) => {
    const greenSeconds = totalY > 0
      ? Math.round((yValues[i] / totalY) * availableGreen)
      : Math.round(availableGreen / input.phases.length);
    const clamped = Math.max(p.minGreen, Math.min(p.maxGreen, greenSeconds));
    return {
      phaseId: p.phaseId, name: p.name,
      greenSeconds: clamped, yellowSeconds: YELLOW_TIME, redClearSeconds: RED_CLEAR_TIME,
      split: Number((clamped / cycle).toFixed(4)),
    };
  });

  return { intersectionId: input.intersectionId, cycleSeconds: cycle, phases, totalLostTime, intersectionY: Number(Y.toFixed(4)) };
}

export function estimateFlowsFromSeverity(severity: string): { criticalFlow: number; saturationFlow: number } {
  const base = 1800;
  switch (severity) {
    case "LOW": return { criticalFlow: 600, saturationFlow: base };
    case "MEDIUM": return { criticalFlow: 1200, saturationFlow: base };
    case "HIGH": return { criticalFlow: 1600, saturationFlow: base * 0.85 };
    default: return { criticalFlow: 900, saturationFlow: base };
  }
}

export function toSignalTimingPlan(
  output: WebsterOutput,
  diagnosticId: string | null,
  planType: "single" | "arterial" | "regional" = "single",
  overrideGreens?: number[]
): Omit<SignalTimingPlan, "id" | "createdAt"> {
  const actualCycle = output.cycleSeconds;
  return {
    diagnosticId,
    intersectionId: output.intersectionId,
    cycleSeconds: actualCycle,
    phases: output.phases.map((p, i) => {
      const green = overrideGreens?.[i] ?? p.greenSeconds;
      return {
        phaseId: p.phaseId, name: p.name,
        greenSeconds: green, yellowSeconds: p.yellowSeconds, redClearSeconds: p.redClearSeconds,
        minGreen: Math.round(green * 0.5), maxGreen: Math.round(green * 1.5),
      };
    }),
    phaseOffsets: output.phases.map(() => 0),
    greenSplits: output.phases.map((p, i) => {
      const green = overrideGreens?.[i] ?? p.greenSeconds;
      return Number((green / actualCycle).toFixed(4));
    }),
    planType,
    rawParams: { totalLostTime: output.totalLostTime, intersectionY: output.intersectionY, algorithm: "webster" },
  };
}
