import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

import { offlineQueue } from "@/lib/offline-queue";
import { corsHeaders, corsOptionsResponse } from "@/lib/cors";
import { guardApi } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export async function OPTIONS(req: NextRequest) {
  return corsOptionsResponse(req);
}

function validateRecord(item: unknown) {
  if (!item || typeof item !== "object") throw new Error("Each record must be an object");
  const r = item as Record<string, unknown>;
  if (typeof r.location !== "string" || !r.location.trim()) throw new Error("location required");
  if (typeof r.flow_rate !== "number" || (r.flow_rate as number) < 0) throw new Error("flow_rate must be >= 0");
  if (typeof r.speed_kmh !== "number" || (r.speed_kmh as number) < 0) throw new Error("speed_kmh must be >= 0");
  if (typeof r.occupancy_pct !== "number" || (r.occupancy_pct as number) < 0 || (r.occupancy_pct as number) > 100) throw new Error("occupancy_pct must be 0-100");
  if (typeof r.recorded_at !== "string") throw new Error("recorded_at required (ISO 8601)");
  return {
    location: (r.location as string).trim(),
    flow_rate: Math.round(r.flow_rate as number),
    speed_kmh: Math.round((r.speed_kmh as number) * 10) / 10,
    occupancy_pct: Math.round((r.occupancy_pct as number) * 10) / 10,
    source: typeof r.source === "string" ? (r.source as string) : "unknown",
    recorded_at: r.recorded_at as string,
  };
}

export async function POST(req: NextRequest) {
  try {
    const auth = await guardApi(req);
    if (!auth.authenticated) return auth.errorResponse!;

    const body = await req.json().catch(() => null);
    if (!body) return NextResponse.json({ success: false, code: 400, msg: "Invalid JSON" }, { status: 400 });
    const rawRecords = Array.isArray(body) ? body : [body];
    if (!rawRecords.length) return NextResponse.json({ success: false, code: 400, msg: "Empty payload" }, { status: 400 });
    if (rawRecords.length > 100) return NextResponse.json({ success: false, code: 400, msg: "Max 100 records/request" }, { status: 400 });

    const records: ReturnType<typeof validateRecord>[] = [];
    const errors: string[] = [];
    for (let i = 0; i < rawRecords.length; i++) {
      try { records.push(validateRecord(rawRecords[i])); } catch (err) { errors.push(`[${i}]: ${err instanceof Error ? err.message : "Invalid"}`); }
    }
    if (errors.length) return NextResponse.json({ success: false, code: 400, msg: "Validation errors", errors }, { status: 400 });

    const { error } = await supabaseAdmin.from("traffic_flow_data").insert(records.map((r) => ({
      location: r.location, flow_rate: r.flow_rate, speed_kmh: r.speed_kmh,
      occupancy_pct: r.occupancy_pct, source: r.source, recorded_at: r.recorded_at,
    })));
    if (error) {
      console.error("[Ingest] DB insert failed, queuing offline:", error.message);
      for (const r of records) {
        offlineQueue.enqueue("traffic_flow_data", {
          location: r.location, flow_rate: r.flow_rate, speed_kmh: r.speed_kmh,
          occupancy_pct: r.occupancy_pct, source: r.source, recorded_at: r.recorded_at,
        });
      }
      await offlineQueue.tryLazyFlush(async (table, payload) => {
        await supabaseAdmin.from(table).insert(payload);
      });
      return NextResponse.json({
        success: true, code: 200,
        data: { ingested: 0, queued: records.length, offline: true },
      }, { status: 200, headers: corsHeaders(req) });
    }

    await offlineQueue.tryLazyFlush(async (table, payload) => {
      await supabaseAdmin.from(table).insert(payload);
    });

    return NextResponse.json({ success: true, code: 200, data: { ingested: records.length } }, { status: 200, headers: corsHeaders(req) });
  } catch (err) {
    console.error("[Ingest] Error:", err);
    return NextResponse.json({ success: false, code: 500, msg: "Internal error" }, { status: 500 });
  }
}
