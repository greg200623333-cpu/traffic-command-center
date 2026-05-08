import { NextRequest, NextResponse } from "next/server";
import { fusionEngine } from "@/lib/adapters/mock-adapter";
import { findAdjacentPairs, TONGZHOU_SEGMENTS, findByName } from "@/lib/topology";
import { guardApi } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const auth = await guardApi(req);
    if (!auth.authenticated) return auth.errorResponse!;

    const body = await req.json().catch(() => ({}));
    const rawName = (body.intersectionName || "").trim();
    const intersection = findByName(rawName) || findByName("新华东街-中山大街");
    if (!intersection) {
      return NextResponse.json({ success: false, msg: "路口不存在" }, { status: 404 });
    }

    const matchName = intersection.name;
    const pairs = findAdjacentPairs(TONGZHOU_SEGMENTS);
    const adjacentNames = pairs
      .filter((p) => p.intersectionA === matchName || p.intersectionB === matchName)
      .map((p) => (p.intersectionA === matchName ? p.intersectionB : p.intersectionA));

    const observation = await fusionEngine.observeIntersection(matchName, adjacentNames.slice(0, 4));

    return NextResponse.json({ success: true, code: 200, data: observation });
  } catch (err) {
    return NextResponse.json({ success: false, code: 500, msg: "融合引擎故障" }, { status: 500 });
  }
}
