import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { websterTiming, estimateFlowsFromSeverity, toSignalTimingPlan, WebsterInput } from "@/lib/signal-timing";

import { corsHeaders, corsOptionsResponse } from "@/lib/cors";
import { guardApi } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export async function OPTIONS(req: NextRequest) {
  return corsOptionsResponse(req);
}

export async function POST(req: NextRequest) {
  try {
    const auth = await guardApi(req);
    if (!auth.authenticated) return auth.errorResponse!;


    const body = await req.json();
    if (!body.intersection_id) {
      return NextResponse.json({ success: false, code: 400, msg: "intersection_id is required" }, { status: 400 });
    }

    const websterInput: WebsterInput = {
      intersectionId: body.intersection_id,
      phases: (body.phases && body.phases.length > 0)
        ? body.phases.map((p: { phase_id?: string; name?: string; critical_flow?: number; saturation_flow?: number; min_green?: number; max_green?: number }) => {
            const defaultFlow = estimateFlowsFromSeverity(body.severity || "MEDIUM");
            return {
              phaseId: p.phase_id || `phase_${Math.random().toString(36).slice(2, 6)}`,
              name: p.name || "未命名相位",
              criticalFlow: p.critical_flow ?? defaultFlow.criticalFlow,
              saturationFlow: p.saturation_flow ?? defaultFlow.saturationFlow,
              minGreen: p.min_green ?? 15,
              maxGreen: p.max_green ?? 60,
            };
          })
        : [
            { phaseId: "phase_A", name: "东西直行", criticalFlow: 900, saturationFlow: 1800, minGreen: 20, maxGreen: 60 },
            { phaseId: "phase_B", name: "东西左转", criticalFlow: 500, saturationFlow: 1800, minGreen: 15, maxGreen: 40 },
            { phaseId: "phase_C", name: "南北直行", criticalFlow: 800, saturationFlow: 1800, minGreen: 20, maxGreen: 60 },
            { phaseId: "phase_D", name: "南北左转", criticalFlow: 400, saturationFlow: 1800, minGreen: 15, maxGreen: 40 },
          ],
    };

    const result = websterTiming(websterInput);
    let finalCycle = result.cycleSeconds;
    let finalGreens = result.phases.map((p) => p.greenSeconds);

    if (body.scenario && ["peak_hour_morning","peak_hour_evening","accident","weather_adverse","vip_convoy","ambulance_priority"].includes(body.scenario)) {
      try {
        const { getScenarioConfig, applyScenarioModifiers } = await import("@/lib/scenario-engine");
        const config = await getScenarioConfig(body.scenario);
        const adjusted = applyScenarioModifiers(finalCycle, finalGreens, config);
        finalCycle = adjusted.adjustedCycle;
        finalGreens = adjusted.adjustedGreens;
      } catch (err) { console.error("[SignalTiming] 场景修饰器加载失败:", err); }
    }

    const plan = toSignalTimingPlan({ ...result, cycleSeconds: finalCycle }, body.diagnostic_id || null, "single", finalGreens);

    const { data, error } = await supabaseAdmin.from("signal_timing_plans").insert({
      diagnostic_id: plan.diagnosticId,
      intersection_id: plan.intersectionId,
      cycle_seconds: plan.cycleSeconds,
      green_splits: plan.greenSplits,
      phase_offsets: plan.phaseOffsets,
      phases: plan.phases,
      plan_type: plan.planType,
      raw_params: plan.rawParams,
    }).select("id, created_at").single();

    if (error) {
      console.error("[SignalTiming] Insert failed:", error);
      return NextResponse.json({ success: false, code: 500, msg: "Failed to save timing plan" }, { status: 500 });
    }

    return NextResponse.json({
      success: true, code: 200,
      data: {
        id: data.id, intersection_id: plan.intersectionId, cycle_seconds: plan.cycleSeconds,
        phases: result.phases.map((p, i) => ({
          phase_id: p.phaseId, name: p.name, green_seconds: finalGreens[i] ?? p.greenSeconds,
          yellow_seconds: p.yellowSeconds, red_clear_seconds: p.redClearSeconds, split: p.split,
        })),
        plan_type: "single", scenario_applied: body.scenario || null,
      },
    }, { status: 200, headers: corsHeaders(req) });
  } catch (err) {
    console.error("[SignalTiming] Error:", err);
    return NextResponse.json({ success: false, code: 500, msg: "Internal server error" }, { status: 500 });
  }
}
