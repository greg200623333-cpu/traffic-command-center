import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { corsHeaders } from "@/lib/cors";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { data, error } = await supabaseAdmin.from("signal_timing_plans")
      .select("id, intersection_id, diagnostic_id, cycle_seconds, green_splits, phase_offsets, phases, plan_type, created_at")
      .eq("id", id).single();
    if (error || !data) return NextResponse.json({ success: false, code: 404, msg: "Not found" }, { status: 404 });
    return NextResponse.json({ success: true, code: 200, data }, { headers: corsHeaders(req) });
  } catch {
    return NextResponse.json({ success: false, code: 500, msg: "Internal error" }, { status: 500 });
  }
}
