
export type SignalPhase = "RED" | "GREEN" | "YELLOW" | "FLASH_RED";

export interface SignalTimingPlan {
  cycleSeconds: number;
  phases: { direction: "NS" | "EW"; phase: SignalPhase; durationSeconds: number }[];
  offsetSeconds: number;
  planId: string;
}

export interface SignalMachineState {
  machineId: string;
  locationName: string;
  currentPlan: SignalTimingPlan;
  currentPhaseIndex: number;
  secondsInPhase: number;
  protocolVersion: "NTCIP-1202" | "GB20999-2007";
  online: boolean;
  temperature: number;
  uptimeHours: number;
  lastCommunication: string;
}

const PRESET_MACHINES: Omit<SignalMachineState, "currentPhaseIndex" | "secondsInPhase">[] = [
  {
    machineId: "SIG_TZ_001",
    locationName: "新华东街-中山大街",
    protocolVersion: "NTCIP-1202",
    online: true,
    temperature: 42,
    uptimeHours: 8760,
    lastCommunication: new Date().toISOString(),
    currentPlan: {
      cycleSeconds: 120,
      phases: [
        { direction: "NS", phase: "GREEN", durationSeconds: 60 },
        { direction: "NS", phase: "YELLOW", durationSeconds: 3 },
        { direction: "NS", phase: "RED", durationSeconds: 0 },  // all-red clearance
        { direction: "EW", phase: "GREEN", durationSeconds: 45 },
        { direction: "EW", phase: "YELLOW", durationSeconds: 3 },
        { direction: "EW", phase: "RED", durationSeconds: 0 },
      ],
      offsetSeconds: 0,
      planId: "PLAN_PEAK_AM",
    },
  },
  {
    machineId: "SIG_TZ_002",
    locationName: "新华东街-玉桥中路",
    protocolVersion: "GB20999-2007",
    online: true,
    temperature: 38,
    uptimeHours: 4380,
    lastCommunication: new Date().toISOString(),
    currentPlan: {
      cycleSeconds: 90,
      phases: [
        { direction: "NS", phase: "GREEN", durationSeconds: 40 },
        { direction: "NS", phase: "YELLOW", durationSeconds: 3 },
        { direction: "EW", phase: "GREEN", durationSeconds: 35 },
        { direction: "EW", phase: "YELLOW", durationSeconds: 3 },
      ],
      offsetSeconds: 15,
      planId: "PLAN_OFFPEAK",
    },
  },
  {
    machineId: "SIG_TZ_003",
    locationName: "新华东街-运河大街",
    protocolVersion: "NTCIP-1202",
    online: true,
    temperature: 45,
    uptimeHours: 17520,
    lastCommunication: new Date().toISOString(),
    currentPlan: {
      cycleSeconds: 150,
      phases: [
        { direction: "NS", phase: "GREEN", durationSeconds: 70 },
        { direction: "NS", phase: "YELLOW", durationSeconds: 3 },
        { direction: "EW", phase: "GREEN", durationSeconds: 65 },
        { direction: "EW", phase: "YELLOW", durationSeconds: 3 },
      ],
      offsetSeconds: 30,
      planId: "PLAN_PEAK_PM",
    },
  },
];

const machineStates = new Map<string, { phaseIdx: number; secondsInPhase: number }>();

function initMachine(machineId: string) {
  if (!machineStates.has(machineId)) {
    machineStates.set(machineId, { phaseIdx: 0, secondsInPhase: 0 });
  }
  return machineStates.get(machineId)!;
}

export function getAllSignalMachines(): SignalMachineState[] {
  const now = new Date().toISOString();
  return PRESET_MACHINES.map((m) => {
    const runtime = initMachine(m.machineId);
    const plan = m.currentPlan;
    const elapsed = Math.floor((Date.now() / 1000) % plan.cycleSeconds);
    let acc = 0;
    let idx = 0;
    let phaseStart = 0;
    for (let i = 0; i < plan.phases.length; i++) {
      const duration = plan.phases[i].durationSeconds;
      if (elapsed < acc + duration) {
        idx = i;
        phaseStart = acc;
        break;
      }
      acc += duration;
    }
    runtime.phaseIdx = idx;
    runtime.secondsInPhase = elapsed - phaseStart;
    return {
      ...m,
      currentPhaseIndex: idx,
      secondsInPhase: runtime.secondsInPhase,
      lastCommunication: now,
    };
  });
}

export function buildNtcipGetResponse(machineId: string): string {
  const machine = getAllSignalMachines().find((m) => m.machineId === machineId);
  if (!machine) return "<ntcip:error>Unknown machine</ntcip:error>";

  const phase = machine.currentPlan.phases[machine.currentPhaseIndex];
  return [
    '<ntcip:objectList>',
    `  <phaseStatusRed>${phase.direction === "EW" ? "on" : "off"}</phaseStatusRed>`,
    `  <phaseStatusYellow>${phase.phase === "YELLOW" ? "on" : "off"}</phaseStatusYellow>`,
    `  <phaseStatusGreen>${phase.phase === "GREEN" ? "on" : "off"}</phaseStatusGreen>`,
    `  <cycleCounter>${machine.currentPlan.cycleSeconds}</cycleCounter>`,
    `  <baseTimer>${machine.secondsInPhase}</baseTimer>`,
    '</ntcip:objectList>',
  ].join("\n");
}

export function buildGb20999Frame(machineId: string): ArrayBuffer {
  const machine = getAllSignalMachines().find((m) => m.machineId === machineId);
  if (!machine) return new ArrayBuffer(0);

  const phase = machine.currentPlan.phases[machine.currentPhaseIndex];
  const data = new Uint8Array(32);
  data[0] = phase.phase === "GREEN" ? 0x01 : 0x00;
  data[1] = phase.phase === "RED" ? 0x01 : 0x00;
  data[2] = phase.phase === "YELLOW" ? 0x01 : 0x00;
  data[3] = machine.currentPlan.cycleSeconds & 0xFF;
  data[4] = (machine.currentPlan.cycleSeconds >> 8) & 0xFF;
  return data.buffer;
}

export function pushTimingPlan(machineId: string, newPlan: SignalTimingPlan): { success: boolean; accepted: boolean } {
  const idx = PRESET_MACHINES.findIndex((m) => m.machineId === machineId);
  if (idx === -1) return { success: false, accepted: false };

  if (!newPlan.phases || newPlan.phases.length === 0) {
    return { success: false, accepted: false };
  }

  if (newPlan.cycleSeconds < 30 || newPlan.cycleSeconds > 300) {
    return { success: true, accepted: false };
  }

  PRESET_MACHINES[idx] = {
    ...PRESET_MACHINES[idx],
    currentPlan: structuredClone(newPlan),
    lastCommunication: new Date().toISOString(),
  };
  machineStates.set(machineId, { phaseIdx: 0, secondsInPhase: 0 });
  return { success: true, accepted: true };
}
