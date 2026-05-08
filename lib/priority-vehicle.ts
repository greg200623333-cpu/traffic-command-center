import { supabaseAdmin } from "./supabaseAdmin";
import { SignalTimingPlan } from "./types";

export interface PriorityRequest {
  vehicleType: "ambulance" | "fire" | "police" | "vip_convoy";
  vehicleId?: string;
  routeIntersectionIds: string[];
  entryDirection?: string;
}

export interface PrioritySignalAdjustment {
  intersectionId: string;
  phaseId: string;
  action: "green_extend" | "red_cut" | "phase_lock";
  extendSeconds: number;
  reason: string;
}

const VEHICLE_PRIORITY_WEIGHT: Record<string, number> = {
  ambulance: 10,
  fire: 10,
  police: 8,
  vip_convoy: 9,
};

function detectApproachPhase(
  plan: SignalTimingPlan,
  entryDirection?: string
): string {
  if (!entryDirection || !plan.phases.length) return plan.phases[0]?.phaseId || "";
  const dir = entryDirection.toLowerCase();
  const phase = plan.phases.find((p) => {
    const name = p.name.toLowerCase();
    if (dir.includes("east") || dir.includes("西")) return name.includes("东西") || name.includes("east") || name.includes("west");
    if (dir.includes("north") || dir.includes("北")) return name.includes("南北") || name.includes("north") || name.includes("south");
    return false;
  });
  return phase?.phaseId || plan.phases[0]?.phaseId || "";
}

export async function generatePriorityAdjustments(
  request: PriorityRequest,
  plans: SignalTimingPlan[]
): Promise<PrioritySignalAdjustment[]> {
  if (!request.routeIntersectionIds.length) return [];
  const weight = VEHICLE_PRIORITY_WEIGHT[request.vehicleType] || 5;
  const adjustments: PrioritySignalAdjustment[] = [];

  for (let i = 0; i < request.routeIntersectionIds.length; i++) {
    const intersectionId = request.routeIntersectionIds[i];
    const plan = plans.find((p) => p.intersectionId === intersectionId);
    if (!plan) continue;

    const phaseId = detectApproachPhase(plan, request.entryDirection);
    const baseExtend = weight >= 9 ? 15 : 10;
    const leadTime = Math.max(0, (request.routeIntersectionIds.length - i - 1) * 5);
    const extendSeconds = Math.min(baseExtend + leadTime, 25);

    adjustments.push({
      intersectionId,
      phaseId,
      action: request.vehicleType === "vip_convoy" ? "phase_lock" : "green_extend",
      extendSeconds,
      reason: `${request.vehicleType} 优先通行 — 路口 ${i + 1}/${request.routeIntersectionIds.length}`,
    });

    if (weight >= 9 && i > 0) {
      adjustments.push({
        intersectionId,
        phaseId,
        action: "red_cut",
        extendSeconds: Math.min(extendSeconds - 5, 15),
        reason: `红灯早断以清空排队车辆`,
      });
    }
  }

  return adjustments;
}

export async function applyPriorityToDatabase(
  eventId: string,
  adjustments: PrioritySignalAdjustment[]
): Promise<void> {
  await supabaseAdmin
    .from("priority_events")
    .update({
      triggered_signals: adjustments,
      status: "active",
    })
    .eq("id", eventId);
}

export async function completePriorityEvent(eventId: string): Promise<void> {
  await supabaseAdmin
    .from("priority_events")
    .update({
      status: "completed",
      completed_at: new Date().toISOString(),
    })
    .eq("id", eventId);
}
