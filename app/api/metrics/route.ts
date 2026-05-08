import { NextResponse } from "next/server";
import { exposePrometheusFormat } from "@/lib/monitoring/metrics";

export const dynamic = "force-dynamic";

export async function GET() {
  const metrics = exposePrometheusFormat();
  return new NextResponse(metrics, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; version=0.0.4",
    },
  });
}
