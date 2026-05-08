import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { coordinateAdjacentIntersections } from "@/lib/regional-coordinator";

import { guardApi } from "@/lib/api-guard";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const auth = await guardApi(req);
    if (!auth.authenticated) return auth.errorResponse!;

    const { data: plans } = await supabaseAdmin
      .from("signal_timing_plans")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    const typedPlans = (plans || []).map((p: { id: string; diagnostic_id: string | null; intersection_id: string; cycle_seconds: number; phases: unknown[]; phase_offsets: number[]; green_splits: number[]; plan_type: string; raw_params: Record<string, unknown> | null; created_at: string }) => ({
      id: p.id,
      diagnosticId: p.diagnostic_id,
      intersectionId: p.intersection_id,
      cycleSeconds: p.cycle_seconds,
      phases: p.phases as any[],
      phaseOffsets: p.phase_offsets as number[],
      greenSplits: p.green_splits as number[],
      planType: p.plan_type as "single" | "arterial" | "regional",
      rawParams: p.raw_params ?? null,
      createdAt: p.created_at,
    }));

    const result = coordinateAdjacentIntersections(typedPlans);

    return NextResponse.json({ success: true, code: 200, data: result });
  } catch (err) {
    console.error("[Regional] Error:", err);
    return NextResponse.json({ success: false, code: 500, msg: "Internal error" }, { status: 500 });
  }
}
