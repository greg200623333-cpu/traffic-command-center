import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { callSumoSimulator } from "@/lib/algorithm-bridge";

import { guardApi } from "@/lib/api-guard";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const auth = await guardApi(req);
    if (!auth.authenticated) return auth.errorResponse!;

    const body = await req.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, code: 400, msg: "Invalid request body" }, { status: 400 });
    }
    const config = (typeof body.config === "object" && body.config !== null) ? body.config : {};
    const signalPrograms = Array.isArray(body.signalPrograms) ? body.signalPrograms.slice(0, 50) : [];
    const result = await callSumoSimulator({
      config,
      signalPrograms,
    });

    return NextResponse.json({ success: true, code: 200, data: result });
  } catch (err) {
    console.error("[Simulate] Error:", err);
    return NextResponse.json({ success: false, code: 500, msg: "Internal error" }, { status: 500 });
  }
}
