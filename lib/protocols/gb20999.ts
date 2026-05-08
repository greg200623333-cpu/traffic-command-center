import { SignalTimingPlan, GB20999Message } from "../types";

export function toGB20999Message(plan: SignalTimingPlan, intersectionId: number, planId: number): GB20999Message {
  return {
    intersectionId, planId, cycleTime: plan.cycleSeconds,
    phases: plan.phases.map((p, i) => ({
      phaseId: i + 1, greenTime: p.greenSeconds, yellowTime: p.yellowSeconds, redClearTime: p.redClearSeconds,
    })),
    timestamp: new Date().toISOString(),
  };
}

export function serializeGB20999(message: GB20999Message): string {
  return JSON.stringify(message);
}
