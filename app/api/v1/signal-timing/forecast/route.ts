import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { callTrafficForecast } from "@/lib/algorithm-bridge";

import { guardApi } from "@/lib/api-guard";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const auth = await guardApi(req);
    if (!auth.authenticated) return auth.errorResponse!;

    const body = await req.json();
    const records = body.records || [];
    const horizonHours = body.horizon_hours || 24;

    if (!records.length) {
      return NextResponse.json(
        { success: false, code: 400, msg: "records required" },
        { status: 400 }
      );
    }

    if (records.length > 1000) {
      return NextResponse.json(
        { success: false, code: 400, msg: "records max 1000 entries" },
        { status: 400 }
      );
    }

    if (horizonHours < 1 || horizonHours > 168) {
      return NextResponse.json(
        { success: false, code: 400, msg: "horizon_hours must be 1-168" },
        { status: 400 }
      );
    }

    const result = await callTrafficForecast({
      locationName: body.location || "unknown",
      horizonHours,
      records,
    });

    return NextResponse.json({ success: true, code: 200, data: result });
  } catch (err) {
    console.error("[Forecast] Error:", err);
    return NextResponse.json(
      { success: false, code: 500, msg: "Internal error" },
      { status: 500 }
    );
  }
}
