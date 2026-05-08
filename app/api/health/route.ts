import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const healthSecret = req.headers.get("x-health-secret") || req.nextUrl.searchParams.get("secret");
  if (process.env.HEALTH_CHECK_SECRET && healthSecret !== process.env.HEALTH_CHECK_SECRET) {
    return NextResponse.json({ status: "unauthorized" }, { status: 401 });
  }

  const checks: Record<string, { status: string; latencyMs?: number }> = {};

  const dbStart = Date.now();
  try {
    const { data } = await supabaseAdmin.from("traffic_diagnostics").select("id").limit(1);
    checks.database = { status: data ? "healthy" : "degraded", latencyMs: Date.now() - dbStart };
  } catch (e) { logger.error("Health: DB check failed", e); checks.database = { status: "unhealthy" }; }

  try {
    const key = process.env.ZHIPU_API_KEY;
    if (!key) { checks.llm = { status: "unconfigured" }; }
    else {
      const llmStart = Date.now();
      const res = await fetch("https://open.bigmodel.cn/api/paas/v4/models", {
        headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(5000),
      });
      checks.llm = { status: res.ok ? "healthy" : "degraded", latencyMs: Date.now() - llmStart };
    }
  } catch (e) { logger.error("Health: LLM check failed", e); checks.llm = { status: "unhealthy" }; }

  try {
    const pyUrl = process.env.PYTHON_ALGO_URL || "http://localhost:8000";
    const pyStart = Date.now();
    const pyRes = await fetch(`${pyUrl}/health`, { signal: AbortSignal.timeout(3000) });
    checks.python_algo = { status: pyRes.ok ? "healthy" : "degraded", latencyMs: Date.now() - pyStart };
  } catch (e) { logger.error("Health: Python algo check failed", e); checks.python_algo = { status: "unreachable" }; }

  const allHealthy = Object.values(checks).every((c) => c.status === "healthy" || c.status === "unconfigured" || c.status === "unreachable");
  return NextResponse.json({ status: allHealthy ? "healthy" : "degraded", checks, timestamp: new Date().toISOString() }, { status: allHealthy ? 200 : 503 });
}
