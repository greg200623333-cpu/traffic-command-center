"use client";

import { useEffect, useState } from "react";
import { Radio, Satellite, Camera, Activity, Loader2 } from "lucide-react";

interface TravelTimeRow {
  source: string;
  fromName: string;
  toName: string;
  travelTimeSeconds: number;
  delaySeconds: number;
  confidence: number;
  speedKmh: number;
}

interface Observation {
  intersectionName: string;
  fusedDelayEstimate: number;
  confidence: number;
  travelTimes: TravelTimeRow[];
  cameraSnapshots: { cameraId: string; queueLengthEstimate: number; vehicleCount: number }[];
  radarData: { sensorId: string; speedKmh: number; occupancyPct: number; flowRate: number }[];
}

const SOURCE_ICONS: Record<string, string> = {
  tencent: "🔷",
  baidu: "🔴",
  amap: "🟠",
  radar: "📡",
  rtsp_camera: "📹",
};

export default function MultiSourcePanel({ locationName }: { locationName: string }) {
  const [data, setData] = useState<Observation | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      try {
        const res = await fetch("/api/v1/multi-source/observe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ intersectionName: locationName }),
          signal: controller.signal,
        });
        const json = await res.json();
        if (json.success && !controller.signal.aborted) setData(json.data);
      } catch (e) { console.error("[MultiSource] Fetch failed:", e instanceof Error ? e.message : e); }
      if (!controller.signal.aborted) setLoading(false);
    }
    load();
    return () => controller.abort();
  }, [locationName]);

  const [realData, setRealData] = useState<{ tencent: number; baidu: number; diffPct: number } | null>(null);

  useEffect(() => {
    if (!data) return;
    const tencentRecords = data.travelTimes.filter((t) => t.source === "tencent");
    const baiduRecords = data.travelTimes.filter((t) => t.source === "baidu");
    if (tencentRecords.length > 0 && baiduRecords.length > 0) {
      const tAvg = tencentRecords.reduce((s, r) => s + r.travelTimeSeconds, 0) / tencentRecords.length;
      const bAvg = baiduRecords.reduce((s, r) => s + r.travelTimeSeconds, 0) / baiduRecords.length;
      setRealData({ tencent: Math.round(tAvg), baidu: Math.round(bAvg), diffPct: Math.round((bAvg - tAvg) / tAvg * 100) });
    }
  }, [data]);

  if (loading || !data) {
    return (
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
        <Loader2 className="h-4 w-4 animate-spin text-tactical-text/50" />
      </div>
    );
  }

  const sourcesActive = [...new Set(data.travelTimes.map((t) => t.source))];
  const radarCount = data.radarData.length;
  const cameraCount = data.cameraSnapshots.length;

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] backdrop-blur-md p-4 space-y-3">
      {/* 标题栏 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Satellite className="h-3.5 w-3.5 text-cyan-400" />
          <span className="text-[11px] font-bold tracking-wider text-tactical-highlight">
            多源融合 · {sourcesActive.length + radarCount + cameraCount} 数据源
          </span>
        </div>
        <span className="text-[10px] font-mono text-tactical-text/60">
          置信度 {data.confidence}%
        </span>
      </div>

      {/* 融合延误估算 */}
      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-bold font-mono text-radar-green">
          {data.fusedDelayEstimate}s
        </span>
        <span className="text-[10px] text-tactical-text/50">融合延误估算</span>
      </div>

      {/* 真实 API 双源对比 */}
      {realData && (
        <div className="flex items-center gap-2 text-[10px] px-2 py-1 rounded bg-green-400/5 border border-green-400/10">
          <span className="text-tactical-text/50">腾讯 {realData.tencent}s</span>
          <span className="text-tactical-text/30">vs</span>
          <span className="text-amber-400">百度 {realData.baidu}s</span>
          <span className="text-radar-green ml-1">延误 +{realData.diffPct}%</span>
        </div>
      )}

      {/* 数据源标签 */}
      <div className="flex gap-2 flex-wrap">
        {sourcesActive.map((s) => (
          <span key={s} className="text-[9px] px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-tactical-text">
            {SOURCE_ICONS[s] || ""} {s}
          </span>
        ))}
        {data.radarData.length > 0 && (
          <span className="text-[9px] px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-tactical-text">
            <Radio className="h-3 w-3 inline mr-1" /> 雷达×{radarCount}
          </span>
        )}
        {data.cameraSnapshots.length > 0 && (
          <span className="text-[9px] px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-tactical-text">
            <Camera className="h-3 w-3 inline mr-1" /> 视频×{cameraCount}
          </span>
        )}
      </div>

      {/* 行程时间对比表 */}
      <div className="space-y-1">
        <div className="text-[9px] text-tactical-text/50 font-mono uppercase tracking-wider">双源行程时间对比</div>
        {data.travelTimes.slice(0, 6).map((t, i) => (
          <div key={i} className="flex items-center justify-between text-[10px] py-0.5 border-b border-white/5">
            <span className="text-tactical-text/60 w-12">{SOURCE_ICONS[t.source]} {t.source}</span>
            <span className="font-mono text-tactical-text">{t.travelTimeSeconds}s</span>
            <span className={`font-mono text-[9px] ${t.delaySeconds > 60 ? "text-rose-400" : "text-amber-400"}`}>
              延误 +{t.delaySeconds}s
            </span>
            <span className="font-mono text-tactical-text/40">{t.speedKmh}km/h</span>
          </div>
        ))}
      </div>

      {/* 摄像头排队估算 */}
      {data.cameraSnapshots.length > 0 && (
        <div className="flex items-center justify-between text-[10px] border-t border-white/10 pt-2">
          <span className="text-tactical-text/60">
            <Camera className="h-3 w-3 inline mr-1" />
            视频排队估算
          </span>
          <span className="font-mono text-radar-green">{data.cameraSnapshots[0].queueLengthEstimate}m</span>
          <span className="font-mono text-tactical-text/60">{data.cameraSnapshots[0].vehicleCount} 辆</span>
        </div>
      )}

      {/* 雷达数据摘要 */}
      {data.radarData.length > 0 && (
        <div className="space-y-1 border-t border-white/10 pt-2">
          <div className="text-[9px] text-tactical-text/50 font-mono uppercase tracking-wider">
            <Activity className="h-3 w-3 inline mr-1" /> 雷达/地磁
          </div>
          {data.radarData.map((r, i) => (
            <div key={i} className="flex justify-between text-[10px]">
              <span className="text-tactical-text/60">{r.sensorId}</span>
              <span className="font-mono text-tactical-text">{r.flowRate} veh/h</span>
              <span className="font-mono text-tactical-text/40">{r.speedKmh}km/h {r.occupancyPct}%</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
