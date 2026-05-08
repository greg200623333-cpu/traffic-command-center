import { NextRequest, NextResponse } from "next/server";
import { TONGZHOU_INTERSECTIONS, findAdjacentPairs, TONGZHOU_SEGMENTS } from "@/lib/topology";
import { guardApi } from "@/lib/api-guard";

interface WhatIfRequest {
  scenario: "intersection_failure" | "signal_offline" | "lane_closure" | "mass_event";
  intersectionName: string;
  durationMinutes: number;
}

interface AffectedRegion {
  intersectionName: string;
  distanceFromSource: number;
  estimatedExtraDelaySeconds: number;
  congestionSpreadPct: number;
  affectedVehicles: number;
}

export async function POST(req: NextRequest) {
  try {
    const auth = await guardApi(req);
    if (!auth.authenticated) return auth.errorResponse!;

    const body = (await req.json()) as WhatIfRequest;

    const inputName = (body.intersectionName || "").trim();
    const sourceIntersection = TONGZHOU_INTERSECTIONS.find(
      (ix) => ix.name === inputName
    ) || TONGZHOU_INTERSECTIONS.find(
      // Fallback: match by partial name (first 6 chars)
      (ix) => inputName.length >= 6 && ix.name.slice(0, 6) === inputName.slice(0, 6)
    ) || TONGZHOU_INTERSECTIONS[0]; // Ultimate fallback: use first intersection
    if (!sourceIntersection) {
      return NextResponse.json({ success: false, msg: "路口不存在" }, { status: 404 });
    }

    const pairs = findAdjacentPairs(TONGZHOU_SEGMENTS);
    const allIntersections = TONGZHOU_INTERSECTIONS.map((ix) => ix.name);

    const sourceName = sourceIntersection.name;
    const distances = new Map<string, number>();
    const bfsQueue: [string, number][] = [[sourceName, 0]];
    distances.set(sourceName, 0);

    while (bfsQueue.length > 0) {
      const [current, dist] = bfsQueue.shift()!;
      const neighbors = pairs
        .filter((p) => p.intersectionA === current || p.intersectionB === current)
        .map((p) => (p.intersectionA === current ? p.intersectionB : p.intersectionA));

      for (const n of neighbors) {
        if (!distances.has(n)) {
          distances.set(n, dist + 1);
          bfsQueue.push([n, dist + 1]);
        }
      }
    }

    const severityFactor =
      body.scenario === "mass_event" ? 3.0 :
      body.scenario === "intersection_failure" ? 2.0 :
      body.scenario === "signal_offline" ? 1.5 : 1.0;

    const affected: AffectedRegion[] = [];
    for (const [name, distance] of distances) {
      if (name === sourceName) {
        affected.push({
          intersectionName: name,
          distanceFromSource: 0,
          estimatedExtraDelaySeconds: Math.round(180 * severityFactor),
          congestionSpreadPct: 100,
          affectedVehicles: Math.round(500 * severityFactor),
        });
      } else {
        const spreadDecay = Math.max(0, 1 - distance * 0.2);
        const spread = Math.round(spreadDecay * 100 * severityFactor * 0.5);
        affected.push({
          intersectionName: name,
          distanceFromSource: distance,
          estimatedExtraDelaySeconds: Math.round(60 * severityFactor * spreadDecay),
          congestionSpreadPct: Math.min(100, spread),
          affectedVehicles: Math.round(500 * severityFactor * spreadDecay * 0.3),
        });
      }
    }

    affected.sort((a, b) => a.distanceFromSource - b.distanceFromSource);

    const totalAffected = affected.reduce((s, a) => s + a.affectedVehicles, 0);
    const totalDelay = affected.reduce((s, a) => s + a.estimatedExtraDelaySeconds * a.affectedVehicles, 0);

    return NextResponse.json({
      success: true,
      code: 200,
      data: {
        scenario: body.scenario,
        sourceIntersection: sourceName,
        durationMinutes: body.durationMinutes,
        affectedRegions: affected,
        summary: {
          totalAffectedIntersections: affected.filter((a) => a.congestionSpreadPct > 10).length,
          totalAffectedVehicles: Math.round(totalAffected),
          totalDelayVehicleMinutes: Math.round(totalDelay / 60),
          worstCaseIntersection: affected[1]?.intersectionName || "N/A",
          recoveryEstimateMinutes: Math.round(body.durationMinutes * 1.5),
        },
      },
    });
  } catch (err) {
    console.error("[WhatIf] Error:", err instanceof Error ? err.message : err);
    return NextResponse.json({ success: false, code: 500, msg: "情景分析失败" }, { status: 500 });
  }
}
