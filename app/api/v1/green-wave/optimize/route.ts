import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { callMaxbandOptimizer } from "@/lib/algorithm-bridge";

import { guardApi } from "@/lib/api-guard";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const auth = await guardApi(req);
    if (!auth.authenticated) return auth.errorResponse!;

    const body = await req.json();
    if (!body.intersections || !Array.isArray(body.intersections)) {
      return NextResponse.json({ success: false, code: 400, msg: "intersections array required" }, { status: 400 });
    }
    if (body.intersections.length > 20) {
      return NextResponse.json({ success: false, code: 400, msg: "Max 20 intersections per request" }, { status: 400 });
    }
    const result = await callMaxbandOptimizer({
      intersections: body.intersections,
      target_speed_kmh: body.target_speed_kmh || 45,
      direction: body.direction || "bidirectional",
    });

    const intersectionIds = body.intersections.map((ix: any) => ix.id);
    await supabaseAdmin.from("green_wave_corridors").insert({
      corridor_name: body.corridor_name || "未命名走廊",
      intersection_ids: intersectionIds, direction: body.direction || "bidirectional",
      offsets_seconds: result.optimized_offsets, common_cycle: result.common_cycle, bandwidth_pct: result.bandwidth_pct, bandwidth_meters: result.bandwidth_meters,
    });

    return NextResponse.json({
      success: true, code: 200,
      data: { ...result, solver: result.solver_status === "ts_fallback" ? "TypeScript (降级)" : "Python PuLP" },
    });
  } catch (err) {
    console.error("[GreenWave] Error:", err);
    return NextResponse.json({ success: false, code: 500, msg: "Internal error" }, { status: 500 });
  }
}
