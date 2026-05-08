// Header: x-cron-secret: <CRON_SECRET>
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { TONGZHOU_INTERSECTIONS, findAdjacentPairs, TONGZHOU_SEGMENTS } from "@/lib/topology";
import { timingSafeEqual } from "crypto";

export const dynamic = "force-dynamic";

function auth(req: NextRequest): boolean {
  const provided = req.headers.get("x-cron-secret") || "";
  const expected = process.env.CRON_SECRET || "";
  if (!provided || !expected || provided.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
}

export async function GET(req: NextRequest) {
  if (!auth(req)) {
    return NextResponse.json({ success: false, msg: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const results: { source: string; success: number; fail: number }[] = [];

  let tencentOk = 0, tencentFail = 0;
  const pairs = findAdjacentPairs(TONGZHOU_SEGMENTS).slice(0, 5); // limit to 5 pairs for cron
  const { getDrivingRoute: tencentRoute } = await import("@/lib/tencent-map");

  for (const pair of pairs) {
    const fromIx = TONGZHOU_INTERSECTIONS.find((ix) => ix.name === pair.intersectionA);
    const toIx = TONGZHOU_INTERSECTIONS.find((ix) => ix.name === pair.intersectionB);
    if (!fromIx || !toIx) continue;

    try {
      const route = await tencentRoute(fromIx.latitude, fromIx.longitude, toIx.latitude, toIx.longitude);
      const speedKmh = Math.round(Math.min(120, route.distanceMeters / Math.max(route.durationSeconds, 1) * 3.6));
      await supabaseAdmin.from("traffic_flow_data").insert({
        location: pair.intersectionA,
        source: "tencent_api",
        flow_rate: Math.round(3600 / Math.max(route.durationSeconds, 1) * 6),
        speed_kmh: speedKmh,
        occupancy_pct: Math.round(Math.max(0, Math.min(100, (1 - speedKmh / 80) * 100))),
        recorded_at: now.toISOString(),
      });
      tencentOk++;
    } catch (e) { tencentFail++; console.error("[Cron] Tencent API failed:", e instanceof Error ? e.message : String(e)); }
  }
  results.push({ source: "tencent_api", success: tencentOk, fail: tencentFail });

  let baiduOk = 0, baiduFail = 0;
  const { getBaiduDrivingRoute: baiduRoute } = await import("@/lib/baidu-map");

  for (const pair of pairs) {
    const fromIx = TONGZHOU_INTERSECTIONS.find((ix) => ix.name === pair.intersectionA);
    const toIx = TONGZHOU_INTERSECTIONS.find((ix) => ix.name === pair.intersectionB);
    if (!fromIx || !toIx) continue;

    try {
      const route = await baiduRoute(fromIx.latitude, fromIx.longitude, toIx.latitude, toIx.longitude);
      const speedKmh = Math.round(Math.min(120, route.distanceMeters / Math.max(route.durationSeconds, 1) * 3.6));
      await supabaseAdmin.from("traffic_flow_data").insert({
        location: pair.intersectionA,
        source: "baidu_api",
        flow_rate: Math.round(3600 / Math.max(route.durationSeconds, 1) * 6),
        speed_kmh: speedKmh,
        occupancy_pct: Math.round(Math.max(0, Math.min(100, (1 - speedKmh / 80) * 100))),
        recorded_at: now.toISOString(),
      });
      baiduOk++;
    } catch (e) { baiduFail++; console.error("[Cron] Baidu API failed:", e instanceof Error ? e.message : String(e)); }
  }
  results.push({ source: "baidu_api", success: baiduOk, fail: baiduFail });

  await supabaseAdmin.from("traffic_flow_data").insert({
    location: "_cron_heartbeat",
    source: "cron_poll",
    flow_rate: tencentOk + baiduOk,
    speed_kmh: 0,
    occupancy_pct: 0,
    recorded_at: now.toISOString(),
  }).then(() => {}, () => {});  // ignore errors on heartbeat

  return NextResponse.json({
    success: true,
    timestamp: now.toISOString(),
    results,
    total: tencentOk + baiduOk,
  });
}

export const maxDuration = 60;
