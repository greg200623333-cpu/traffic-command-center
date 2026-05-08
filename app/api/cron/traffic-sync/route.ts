import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { fetchAllTrafficData, getQuotaStats } from "@/lib/traffic-provider";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 *
 * POST /api/cron/traffic-sync
 * Header: x-cron-secret: <CRON_SECRET>
 *
 */
export async function POST(req: NextRequest) {
  const cronSecret = req.headers.get("x-cron-secret");
  if (cronSecret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const startTime = Date.now();

  try {
    const samples = await fetchAllTrafficData();

    if (samples.length === 0) {
      return NextResponse.json({
        success: false,
        msg: "所有地图 API 均返回空数据",
        quota: getQuotaStats(),
      }, { status: 502 });
    }

    const now = new Date().toISOString();
    const records = samples.map((s) => ({
      location: s.locationName,
      flow_rate: s.flowRate,
      speed_kmh: s.speedKmh,
      occupancy_pct: Math.max(0, Math.min(100, Math.round(s.occupancyPct * 10) / 10)),
      source: s.source,
      recorded_at: now,
    }));

    const autoSources = ["amap", "tencent", "baidu"];
    await supabaseAdmin
      .from("traffic_flow_data")
      .delete()
      .in("source", autoSources)
      .lt("recorded_at", new Date(Date.now() - 3600000).toISOString());

    const { error } = await supabaseAdmin.from("traffic_flow_data").insert(records);
    if (error) {
      console.error("[TrafficSync] DB insert failed:", error.message);
      return NextResponse.json({ error: "DB insert failed" }, { status: 500 });
    }

    const elapsed = (Date.now() - startTime) / 1000;
    const sources = [...new Set(samples.map((s) => s.source))];

    console.log(`[TrafficSync] ${records.length} 条 (${sources.join("+")}) ${elapsed.toFixed(1)}s`);

    return NextResponse.json({
      success: true,
      synced: records.length,
      elapsedSeconds: Math.round(elapsed * 10) / 10,
      sources,
      quota: getQuotaStats(),
      samples: samples.map((s) => ({ name: s.locationName, ci: s.congestionIndex, src: s.source })),
    });
  } catch (err) {
    console.error("[TrafficSync]", err);
    return NextResponse.json({ error: "Sync failed" }, { status: 500 });
  }
}
