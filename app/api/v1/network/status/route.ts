import { NextRequest, NextResponse } from "next/server";
import { supabasePublic } from "@/lib/supabaseClient";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { calcCongestionIndex } from "@/lib/estimators";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const swLat = Math.max(-90, Math.min(90, parseFloat(url.searchParams.get("sw_lat") || "39.87")));
    const swLng = Math.max(-180, Math.min(180, parseFloat(url.searchParams.get("sw_lng") || "116.62")));
    const neLat = Math.max(-90, Math.min(90, parseFloat(url.searchParams.get("ne_lat") || "39.93")));
    const neLng = Math.max(-180, Math.min(180, parseFloat(url.searchParams.get("ne_lng") || "116.70")));

    const { data: intersections } = await supabasePublic
      .from("intersections")
      .select("id, name, latitude, longitude, road_class")
      .gte("latitude", swLat).lte("latitude", neLat)
      .gte("longitude", swLng).lte("longitude", neLng)
      .limit(200);

    if (!intersections?.length) return NextResponse.json({ type: "FeatureCollection", features: [] });

    const locationNames = intersections.map((ix: { name: string }) => ix.name);
    const { data: flows } = await supabaseAdmin.from("traffic_flow_data")
      .select("location, flow_rate, speed_kmh, occupancy_pct, recorded_at")
      .in("location", locationNames).order("recorded_at", { ascending: false }).limit(locationNames.length * 3);

    const flowMap = new Map<string, any>();
    if (flows) for (const f of flows) { if (!flowMap.has(f.location)) flowMap.set(f.location, f); }

    const features = intersections.map((ix: { id: string; name: string; latitude: unknown; longitude: unknown; road_class: string }) => {
      const flow = flowMap.get(ix.name);
      const speed = flow ? Number(flow.speed_kmh) : 60;
      const occupancy = flow ? Number(flow.occupancy_pct) : 5;
      const congestion = calcCongestionIndex(speed, occupancy);
      return {
        type: "Feature" as const,
        geometry: { type: "Point" as const, coordinates: [Number(ix.longitude), Number(ix.latitude)] },
        properties: { id: ix.id, name: ix.name, roadClass: ix.road_class, speedKmh: speed, occupancyPct: occupancy, flowRate: flow ? flow.flow_rate : 0, congestionIndex: congestion, recordedAt: flow ? flow.recorded_at : null },
      };
    });

    return NextResponse.json({ type: "FeatureCollection", features });
  } catch (err) {
    console.error("[NetworkStatus] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
