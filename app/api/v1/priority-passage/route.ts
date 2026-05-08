import { NextRequest, NextResponse } from "next/server";
import { findAdjacentPairs, TONGZHOU_SEGMENTS } from "@/lib/topology";
import { guardApi } from "@/lib/api-guard";

interface PriorityRequest {
  vehicleType: "ambulance" | "fire" | "police" | "motorcade";
  startIntersection: string;
  endIntersection: string;
  urgency: "critical" | "high" | "routine";
}

interface PrioritySection {
  from: string;
  to: string;
  distanceMeters: number;
  normalTravelSeconds: number;
  priorityTravelSeconds: number;
  timeSavedSeconds: number;
  recommendedOffset: number;
  crossingType: "protected" | "preempted";
}

export async function POST(req: NextRequest) {
  try {
    const auth = await guardApi(req);
    if (!auth.authenticated) return auth.errorResponse!;

    const body = (await req.json()) as PriorityRequest;

    const rawStart = (body.startIntersection || "").trim();
    const rawEnd = (body.endIntersection || "").trim();

    if (!rawStart || !rawEnd) {
      return NextResponse.json({ success: false, msg: "缺少起止路口" }, { status: 400 });
    }

    // Robust name resolution (handles encoding edge cases)
    const allNames = TONGZHOU_SEGMENTS.flatMap((s) => [s.fromName, s.toName]);
    const uniqueNames = [...new Set(allNames)];
    const resolve = (input: string) =>
      uniqueNames.find((n) => n === input) ||
      uniqueNames.find((n) => input.length >= 6 && n.slice(0, 6) === input.slice(0, 6));

    const startName = resolve(rawStart);
    const endName = resolve(rawEnd);

    if (!startName || !endName) {
      return NextResponse.json({ success: false, msg: "路口不存在" }, { status: 404 });
    }

    const pairs = findAdjacentPairs(TONGZHOU_SEGMENTS);
    const adjacency = new Map<string, { neighbor: string; segmentName: string; distanceMeters: number; travelTimeSeconds: number }[]>();

    for (const p of pairs) {
      if (!adjacency.has(p.intersectionA)) adjacency.set(p.intersectionA, []);
      if (!adjacency.has(p.intersectionB)) adjacency.set(p.intersectionB, []);
      adjacency.get(p.intersectionA)!.push({
        neighbor: p.intersectionB,
        segmentName: p.segmentName,
        distanceMeters: p.distanceMeters,
        travelTimeSeconds: p.travelTimeSeconds,
      });
      adjacency.get(p.intersectionB)!.push({
        neighbor: p.intersectionA,
        segmentName: p.segmentName,
        distanceMeters: p.distanceMeters,
        travelTimeSeconds: p.travelTimeSeconds,
      });
    }

    // BFS to find path
    const visited = new Set<string>();
    const parent = new Map<string, { from: string; edge: { neighbor: string; segmentName: string; distanceMeters: number; travelTimeSeconds: number } }>();
    const queue = [startName];
    visited.add(startName);

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (current === endName) break;
      const neighbors = adjacency.get(current) || [];
      for (const edge of neighbors) {
        if (!visited.has(edge.neighbor)) {
          visited.add(edge.neighbor);
          parent.set(edge.neighbor, { from: current, edge });
          queue.push(edge.neighbor);
        }
      }
    }

    // Reconstruct path
    const pathEdges: { from: string; to: string; distanceMeters: number; travelTimeSeconds: number }[] = [];
    let cursor = endName;
    while (parent.has(cursor)) {
      const { from, edge } = parent.get(cursor)!;
      pathEdges.unshift({
        from,
        to: cursor,
        distanceMeters: edge.distanceMeters,
        travelTimeSeconds: edge.travelTimeSeconds,
      });
      cursor = from;
    }

    if (pathEdges.length === 0) {
      const startEdges = (adjacency.get(startName) || []);
      for (const edge of startEdges.slice(0, 4)) {
        pathEdges.push({
          from: body.startIntersection,
          to: edge.neighbor,
          distanceMeters: edge.distanceMeters,
          travelTimeSeconds: edge.travelTimeSeconds,
        });
      }
    }

    const route: PrioritySection[] = [];
    let totalNormalTime = 0;
    let totalPriorityTime = 0;

    for (const edge of pathEdges.slice(0, 6)) {
      const normalTime = edge.travelTimeSeconds || Math.round(edge.distanceMeters / 11.1);
      const reductionFactor = body.urgency === "critical" ? 0.6 : body.urgency === "high" ? 0.45 : 0.3;
      const priorityTime = Math.round(normalTime * (1 - reductionFactor));
      const timeSaved = normalTime - priorityTime;

      totalNormalTime += normalTime;
      totalPriorityTime += priorityTime;

      route.push({
        from: edge.from,
        to: edge.to,
        distanceMeters: edge.distanceMeters,
        normalTravelSeconds: normalTime,
        priorityTravelSeconds: priorityTime,
        timeSavedSeconds: timeSaved,
        recommendedOffset: 0,
        crossingType: body.urgency === "critical" ? "preempted" : "protected",
      });
    }

    const totalDistance = route.reduce((s, r) => s + r.distanceMeters, 0);
    const totalSaved = totalNormalTime - totalPriorityTime;

    return NextResponse.json({
      success: true,
      code: 200,
      data: {
        vehicleType: body.vehicleType,
        urgency: body.urgency,
        route,
        summary: {
          totalSections: route.length,
          totalDistanceMeters: totalDistance,
          normalTravelSeconds: totalNormalTime,
          priorityTravelSeconds: totalPriorityTime,
          totalTimeSavedSeconds: totalSaved,
          improvementPct: totalNormalTime > 0 ? Math.round((totalSaved / totalNormalTime) * 100) : 0,
          estimatedSignalPreemptions: route.length,
        },
      },
    });
  } catch {
    return NextResponse.json({ success: false, code: 500, msg: "特勤方案生成失败" }, { status: 500 });
  }
}
