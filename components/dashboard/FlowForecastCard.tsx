"use client";

import { useEffect, useState } from "react";
import { TrendingUp, Loader2 } from "lucide-react";
import { supabasePublic } from "@/lib/supabaseClient";

interface ForecastPoint {
  timestamp: string;
  predicted: number;
  lower: number;
  upper: number;
}

export default function FlowForecastCard({ locationName }: { locationName: string }) {
  const [loading, setLoading] = useState(true);
  const [forecast, setForecast] = useState<ForecastPoint[]>([]);
  const [method, setMethod] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      const since = new Date(Date.now() - 7 * 86400000).toISOString();
      const { data } = await supabasePublic
        .from("traffic_flow_data")
        .select("recorded_at, flow_rate")
        .eq("location", locationName)
        .gte("recorded_at", since)
        .order("recorded_at", { ascending: true })
        .abortSignal(controller.signal);

      if (controller.signal.aborted) return;

      if (data && data.length >= 24) {
        try {
          const forecastRes = await fetch("/api/v1/signal-timing/forecast", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({
              records: data.map((r: { recorded_at: string; flow_rate: number }) => ({
                recorded_at: r.recorded_at,
                flow_rate: r.flow_rate,
              })),
              horizon_hours: 24,
              location: locationName,
            }),
            signal: controller.signal,
          });

          if (!forecastRes.ok) {
            throw new Error(`Forecast API returned ${forecastRes.status}`);
          }

          const json = await forecastRes.json();
          if (json.data?.horizon && !controller.signal.aborted) {
            setForecast(json.data.horizon);
            setMethod(json.data.method || "python");
            setLoading(false);
            return;
          }
        } catch {
        }
      }

      if (controller.signal.aborted) return;

      const hourlyMap = new Map<number, number[]>();
      for (const r of (data || [])) {
        const h = new Date(r.recorded_at).getHours();
        if (!hourlyMap.has(h)) hourlyMap.set(h, []);
        hourlyMap.get(h)!.push(r.flow_rate);
      }

      const allVals = (data || []).map((r: any) => r.flow_rate);
      const globalBaseline =
        allVals.length > 0 ? allVals.reduce((a: number, b: number) => a + b, 0) / allVals.length : 500;

      const now = new Date();
      const preds: ForecastPoint[] = [];
      for (let i = 0; i < 24; i++) {
        const h = (now.getHours() + i + 1) % 24;
        const vals = hourlyMap.get(h);
        const avg =
          vals && vals.length > 0
            ? vals.slice(-3).reduce((a, b) => a + b, 0) / Math.min(3, vals.length)
            : globalBaseline;
        preds.push({
          timestamp: new Date(now.getTime() + (i + 1) * 3600000).toISOString(),
          predicted: Math.round(avg),
          lower: Math.round(avg * 0.75),
          upper: Math.round(avg * 1.25),
        });
      }

      if (!controller.signal.aborted) {
        setForecast(preds);
        setMethod("local_ma");
        setLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [locationName]);

  if (loading) {
    return (
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-center">
        <Loader2 className="h-4 w-4 animate-spin mx-auto text-tactical-text/50" />
      </div>
    );
  }

  if (forecast.length === 0) {
    return (
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-center">
        <span className="text-[10px] text-tactical-text/50 font-mono">该路口暂无足够历史数据</span>
      </div>
    );
  }

  const maxVal = Math.max(...forecast.map((p) => p.predicted), 1);

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] backdrop-blur-md p-4">
      <div className="flex items-center gap-2 mb-3">
        <TrendingUp className="h-3.5 w-3.5 text-blue-400" />
        <span className="text-[11px] font-bold tracking-wider text-tactical-highlight">
          流量预测 · {method}
        </span>
      </div>
      <div className="flex items-end gap-[2px] h-32">
        {forecast.map((p, i) => {
          const h = (p.predicted / maxVal) * 100;
          return (
            <div
              key={i}
              className="flex-1 relative group"
              title={`${new Date(p.timestamp).getHours()}:00 — ${p.predicted}`}
            >
              <div
                className="w-full rounded-t-sm bg-blue-400/30 hover:bg-blue-400/60 transition-colors"
                style={{ height: `${Math.max(2, h)}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="flex justify-between mt-1 text-[9px] text-tactical-text/40 font-mono">
        <span>+1h</span>
        <span>+12h</span>
        <span>+24h</span>
      </div>
    </div>
  );
}
