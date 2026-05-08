import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const url = new URL(req.url);
  const days = Math.min(Math.max(parseInt(url.searchParams.get("days") || "30"), 1), 90);
  const since = new Date(Date.now() - days * 86400000).toISOString();

  const { data, error } = await supabaseAdmin
    .from("traffic_diagnostics")
    .select("source_api_key, total_tokens, prompt_tokens, completion_tokens, created_at")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(5000);

  if (error) {
    console.error("[Console API] 查询用量失败:", error);
    return NextResponse.json({ error: "查询失败" }, { status: 500 });
  }

  const rows = data ?? [];

  const totalPrompt = rows.reduce((s, r) => s + (r.prompt_tokens || 0), 0);
  const totalCompletion = rows.reduce((s, r) => s + (r.completion_tokens || 0), 0);
  const totalTokens = rows.reduce((s, r) => s + (r.total_tokens || 0), 0);

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayRows = rows.filter((r) => (r.created_at as string)?.slice(0, 10) === todayStr);
  const todayTokens = todayRows.reduce((s, r) => s + (r.total_tokens || 0), 0);

  const keyMap = new Map<string, { agency: string; total: number; count: number }>();
  for (const row of rows) {
    const k = row.source_api_key || "内部调用";
    const existing = keyMap.get(k);
    if (existing) {
      existing.total += row.total_tokens || 0;
      existing.count += 1;
    } else {
      keyMap.set(k, { agency: k, total: row.total_tokens || 0, count: 1 });
    }
  }
  const byKey = Array.from(keyMap.values())
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  const dailyMap = new Map<string, number>();
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    dailyMap.set(d.toISOString().slice(0, 10), 0);
  }
  for (const row of rows) {
    const day = (row.created_at as string)?.slice(0, 10);
    if (dailyMap.has(day)) {
      dailyMap.set(day, (dailyMap.get(day) || 0) + (row.total_tokens || 0));
    }
  }
  const daily = Array.from(dailyMap.entries()).map(([date, tokens]) => ({
    date,
    tokens,
  }));

  return NextResponse.json({
    summary: {
      totalPrompt,
      totalCompletion,
      totalTokens,
      todayTokens,
      totalCalls: rows.length,
      todayCalls: todayRows.length,
    },
    byKey,
    daily,
  });
}
