import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

import { guardApi } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const auth = await guardApi(req);
    if (!auth.authenticated) return auth.errorResponse!;

    const body = await req.json();
    const { scenario_type, intersection_ids, duration_minutes } = body;
    if (!scenario_type) {
      return NextResponse.json({ success: false, code: 400, msg: "scenario_type required" }, { status: 400 });
    }

    const VALID_SCENARIOS = ["peak_hour_morning", "peak_hour_evening", "accident", "weather_adverse", "vip_convoy", "ambulance_priority"];
    if (!VALID_SCENARIOS.includes(scenario_type)) {
      return NextResponse.json({ success: false, code: 400, msg: `Invalid scenario_type. Valid: ${VALID_SCENARIOS.join(", ")}` }, { status: 400 });
    }

    const { data: config } = await supabaseAdmin
      .from("scenario_configs")
      .select("*")
      .eq("scenario_type", scenario_type)
      .single();

    const expires_at = new Date();
    expires_at.setMinutes(expires_at.getMinutes() + (duration_minutes || 30));

    return NextResponse.json({
      success: true,
      code: 200,
      data: {
        scenario_type,
        active: true,
        cycle_modifier: config?.cycle_modifier ?? 1.0,
        split_modifier: config?.split_modifier ?? 1.0,
        priority_level: config?.priority_level ?? 0,
        affected_intersections: intersection_ids || [],
        expires_at: expires_at.toISOString(),
      },
    });
  } catch (err) {
    console.error("[ScenarioTrigger] Error:", err);
    return NextResponse.json({ success: false, code: 500, msg: "Internal error" }, { status: 500 });
  }
}
