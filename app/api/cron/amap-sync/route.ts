import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { fetchAllTrafficData, getQuotaStats } from "@/lib/traffic-provider";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 */
export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const expectedToken = `Bearer ${process.env.CRON_SECRET}`;
  const cronSecret = req.headers.get("x-cron-secret");
  if (authHeader !== expectedToken && cronSecret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const startTime = Date.now();
    const samples = await fetchAllTrafficData();
    const records = samples.map((s) => ({
      location: s.locationName,
      flow_rate: s.flowRate,
      speed_kmh: s.speedKmh,
      occupancy_pct: Math.max(0, Math.min(100, Math.round(s.occupancyPct * 10) / 10)),
      source: s.source,
      recorded_at: new Date().toISOString(),
    }));

    if (records.length === 0) {
      return NextResponse.json({ success: false, msg: "所有API返回空数据" }, { status: 502 });
    }

    const { error } = await supabaseAdmin.from("traffic_flow_data").insert(records);
    if (error) {
      console.error("[AmapSync] DB insert failed:", error.message);
      return NextResponse.json({ error: "Insert failed" }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      synced: records.length,
      elapsedSeconds: Math.round((Date.now() - startTime) / 100) / 10,
      sources: [...new Set(samples.map((s) => s.source))],
      quota: getQuotaStats(),
    });
  } catch (err) {
    console.error("[AmapSync] Error:", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
