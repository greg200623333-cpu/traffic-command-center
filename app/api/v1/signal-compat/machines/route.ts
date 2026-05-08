import { NextRequest, NextResponse } from "next/server";
import {
  getAllSignalMachines,
  buildNtcipGetResponse,
  pushTimingPlan,
} from "@/lib/protocols/signal-emulator";
import { guardApi } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await guardApi(req);
  if (!auth.authenticated) return auth.errorResponse!;

  const machineId = req.nextUrl.searchParams.get("machineId");
  const protocol = req.nextUrl.searchParams.get("protocol");

  if (machineId && protocol === "ntcip") {
    const xml = buildNtcipGetResponse(machineId);
    return new NextResponse(xml, { headers: { "Content-Type": "application/xml" } });
  }

  const machines = getAllSignalMachines();
  return NextResponse.json({ success: true, code: 200, data: machines });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await guardApi(req);
    if (!auth.authenticated) return auth.errorResponse!;

    const body = await req.json();
    const { machineId, newPlan } = body;
    if (!machineId || !newPlan) {
      return NextResponse.json({ success: false, msg: "缺少 machineId 或 newPlan" }, { status: 400 });
    }

    const result = pushTimingPlan(machineId, newPlan);
    return NextResponse.json({ success: true, data: result });
  } catch {
    return NextResponse.json({ success: false, code: 500, msg: "信号机通信失败" }, { status: 500 });
  }
}
