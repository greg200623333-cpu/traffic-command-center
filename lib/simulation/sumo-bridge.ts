import { SignalTimingPlan, GreenWaveCorridor } from "../types";

export interface SumoNetworkConfig {
  netFile: string;
  routeFile: string;
  additionalFiles?: string[];
  beginTime: number;
  endTime: number;
  stepLength: number;
}

export interface SumoSignalProgram {
  tlLogicId: string;
  programId: string;
  offset: number;
  phases: {
    duration: number;
    state: string;
  }[];
}

export interface SumoSimulationResult {
  averageDelay: number;
  averageSpeed: number;
  totalStoppedVehicles: number;
  totalTravelTime: number;
  queueLengths: Record<string, number>;
  emissionCO2: number;
}

export function buildTlLogicFromPlan(
  plan: SignalTimingPlan,
  tlLogicId: string,
  programId = "0"
): SumoSignalProgram {
  const phases = plan.phases.map((p) => ({
    duration: p.greenSeconds + p.yellowSeconds + p.redClearSeconds,
    state: "GGGG" + "rrrr",
  }));

  return {
    tlLogicId,
    programId,
    offset: plan.phaseOffsets[0] || 0,
    phases,
  };
}

export function generateAdditionalXml(
  plans: SignalTimingPlan[],
  corridors: GreenWaveCorridor[]
): string {
  const tlLogics = plans.map((plan, i) => {
    const prog = buildTlLogicFromPlan(plan, `J${i}`);
    const phaseXml = prog.phases
      .map((ph) => `      <phase duration="${ph.duration}" state="${ph.state}"/>`)
      .join("\n");
    return [
      `    <tlLogic id="${prog.tlLogicId}" type="static" programID="${prog.programId}" offset="${prog.offset}">`,
      phaseXml,
      `    </tlLogic>`,
    ].join("\n");
  });

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<additional>`,
    ...tlLogics,
    `</additional>`,
  ].join("\n");
}

export async function runSumoSimulation(
  config: SumoNetworkConfig,
  signalPrograms: SumoSignalProgram[]
): Promise<SumoSimulationResult> {
  const pythonUrl = process.env.PYTHON_ALGO_URL || "http://localhost:8000";

  const res = await fetch(`${pythonUrl}/simulate/sumo`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ config, signalPrograms }),
    signal: AbortSignal.timeout(120000),
  });

  if (!res.ok) {
    throw new Error(`SUMO simulation failed: ${res.status} ${await res.text()}`);
  }

  return res.json();
}

export function estimateImprovement(
  baseline: SumoSimulationResult,
  optimized: SumoSimulationResult
): {
  delayReductionPct: number;
  speedImprovementPct: number;
  stopReductionPct: number;
  co2ReductionPct: number;
} {
  const safeDiv = (a: number, b: number) => (b === 0 ? 0 : (a - b) / b);
  return {
    delayReductionPct: Number((safeDiv(baseline.averageDelay, optimized.averageDelay) * 100).toFixed(2)),
    speedImprovementPct: Number((safeDiv(optimized.averageSpeed, baseline.averageSpeed) * 100).toFixed(2)),
    stopReductionPct: Number((safeDiv(baseline.totalStoppedVehicles, optimized.totalStoppedVehicles) * 100).toFixed(2)),
    co2ReductionPct: Number((safeDiv(baseline.emissionCO2, optimized.emissionCO2) * 100).toFixed(2)),
  };
}
