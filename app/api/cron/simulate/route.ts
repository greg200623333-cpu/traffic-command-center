import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { TONGZHOU_ROADS, generateFlow } from "@/lib/mock-engine";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const expectedToken = `Bearer ${process.env.CRON_SECRET}`;
    const cronSecret = req.headers.get("x-cron-secret");
    if (authHeader !== expectedToken && cronSecret !== process.env.CRON_SECRET) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const now = new Date();
    const hour = parseInt(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Shanghai" }).format(now));
    const records = TONGZHOU_ROADS.map((road) => {
      const isInbound = road.lng > 116.665;
      const { flow, speed, occupancy } = generateFlow(hour, isInbound);
      return {
        location: road.name,
        flow_rate: flow,
        speed_kmh: Math.round(speed * 10) / 10,
        occupancy_pct: Math.round(occupancy * 10) / 10,
        source: "cron_simulator",
        recorded_at: now.toISOString(),
      };
    });

    const { error } = await supabaseAdmin.from("traffic_flow_data").insert(records);
    if (error) { console.error("[Cron] Insert failed:", error); return NextResponse.json({ error: "Insert failed" }, { status: 500 }); }

    return NextResponse.json({
      success: true, simulated_at: now.toISOString(), records: records.length, hour,
      peak_active: (hour >= 7 && hour <= 9) || (hour >= 17 && hour <= 19),
    });
  } catch (err) {
    console.error("[Cron] Error:", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
