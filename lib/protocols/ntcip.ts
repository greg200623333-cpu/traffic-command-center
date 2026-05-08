import { SignalTimingPlan } from "../types";

export interface NtcipPhaseEntry {
  phaseNumber: number;
  phaseType: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  minGreen: number;
  maxGreen: number;
  yellowChange: number;
  redClearance: number;
  pedestrianWalk: number;
  pedestrianClearance: number;
}

export interface NtcipMessage {
  protocolVersion: "1202" | "1203";
  controllerId: number;
  planId: number;
  cycleTime: number;
  offset: number;
  phases: NtcipPhaseEntry[];
  timestamp: string;
}

const PHASE_TYPE_MAP: Record<string, number> = {
  straight: 1,
  left: 2,
  right: 3,
  pedestrian: 8,
};

export function toNtcipMessage(
  plan: SignalTimingPlan,
  controllerId: number,
  protocolVersion: "1202" | "1203" = "1203"
): NtcipMessage {
  return {
    protocolVersion,
    controllerId,
    planId: parseInt(plan.intersectionId.replace(/\D/g, ""), 10) || 1,
    cycleTime: plan.cycleSeconds,
    offset: plan.phaseOffsets[0] || 0,
    phases: plan.phases.map((p, i) => {
      const name = p.name.toLowerCase();
      let phaseType = 1;
      if (name.includes("左转") || name.includes("left")) phaseType = 2;
      else if (name.includes("右转") || name.includes("right")) phaseType = 3;
      else if (name.includes("人行") || name.includes("ped")) phaseType = 8;

      return {
        phaseNumber: i + 1,
        phaseType: phaseType as NtcipPhaseEntry["phaseType"],
        minGreen: p.minGreen ?? 7,
        maxGreen: p.maxGreen ?? 60,
        yellowChange: p.yellowSeconds ?? 3,
        redClearance: p.redClearSeconds ?? 2,
        pedestrianWalk: phaseType === 8 ? p.greenSeconds : 0,
        pedestrianClearance: phaseType === 8 ? (p.yellowSeconds ?? 3) : 0,
      };
    }),
    timestamp: new Date().toISOString(),
  };
}

export function serializeNtcip(message: NtcipMessage): string {
  const header = `NTCIP-${message.protocolVersion}`;
  const lines = [
    header,
    `ControllerID=${message.controllerId}`,
    `PlanID=${message.planId}`,
    `CycleTime=${message.cycleTime}`,
    `Offset=${message.offset}`,
    `PhaseCount=${message.phases.length}`,
    ...message.phases.map(
      (p) =>
        `PHASE${p.phaseNumber}:${p.phaseType}:${p.minGreen}:${p.maxGreen}:${p.yellowChange}:${p.redClearance}`
    ),
    `TS=${message.timestamp}`,
  ];
  return lines.join("\r\n");
}
