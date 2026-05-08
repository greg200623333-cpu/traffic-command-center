import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

import { guardApi } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

const VEHICLE_NAMES: Record<string, string> = {
  ambulance: "救护车",
  fire: "消防车",
  police: "警车",
  vip_convoy: "VIP车队",
};
function vehicleName(type: string): string { return VEHICLE_NAMES[type] || type; }

export async function POST(req: NextRequest) {
  try {
    const auth = await guardApi(req);
    if (!auth.authenticated) return auth.errorResponse!;

    const body = await req.json();
    const { vehicleType, routeIntersectionIds, vehicleId } = body;
    if (!vehicleType || !routeIntersectionIds?.length) {
      return NextResponse.json({ success: false, code: 400, msg: "缺少必要参数: vehicleType 和 routeIntersectionIds" }, { status: 400 });
    }
    if (routeIntersectionIds.length > 50) {
      return NextResponse.json({ success: false, code: 400, msg: "routeIntersectionIds 最多50个路口" }, { status: 400 });
    }

    const { data: event, error } = await supabaseAdmin.from("priority_events").insert({
      vehicle_type: vehicleType, vehicle_id: vehicleId || null,
      route_intersection_ids: routeIntersectionIds, status: "active",
    }).select("id, created_at").single();

    if (error) return NextResponse.json({ success: false, code: 500, msg: "优先通行事件创建失败" }, { status: 500 });

    return NextResponse.json({
      success: true, code: 200,
      data: { event_id: event.id, status: "active", message: `${vehicleName(vehicleType)}优先路线已锁定，覆盖 ${routeIntersectionIds.length} 个路口`, created_at: event.created_at },
    });
  } catch (err) {
    console.error("[Priority] Error:", err);
    return NextResponse.json({ success: false, code: 500, msg: "Internal error" }, { status: 500 });
  }
}
