"use client";

import { useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Leaf,
} from "lucide-react";
import { supabasePublic } from "@/lib/supabaseClient";

interface MetricData {
  label: string;
  value: number;
  unit: string;
  decimals: number;
  colorClass: string;
  glowClass?: string;
  subText: React.ReactNode;
  icon: React.ElementType;
  decoration?: "sparkline" | "ping" | "progress" | "leaf";
  sparklineData?: number[];
  progressPct?: number;
}

function AnimatedNumber({
  value,
  decimals = 0,
}: {
  value: number;
  decimals?: number;
}) {
  const [display, setDisplay] = useState(0);
  const frameRef = useRef<number>(0);
  const startRef = useRef<number>(0);
  const fromRef = useRef<number>(0);

  useEffect(() => {
    fromRef.current = display;
    startRef.current = performance.now();
    const duration = 900;

    const tick = (now: number) => {
      const elapsed = now - startRef.current;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = fromRef.current + (value - fromRef.current) * eased;
      setDisplay(current);
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(tick);
      }
    };

    frameRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameRef.current);
  }, [value]);

  return (
    <span className="tabular-nums">
      {decimals > 0 ? display.toFixed(decimals) : Math.round(display)}
    </span>
  );
}

function Sparkline({ data }: { data: number[] }) {
  const width = 120;
  const height = 40;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;

  const points = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * width;
      const y = height - ((v - min) / range) * height;
      return `${x},${y}`;
    })
    .join(" ");

  const fillPath = `0,${height} ${points} ${width},${height}`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="absolute bottom-2 right-2 opacity-40 pointer-events-none"
      style={{ overflow: "visible" }}
    >
      <defs>
        <linearGradient id="sparkGradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffcc00" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#ffcc00" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={fillPath} fill="url(#sparkGradient)" />
      <polyline
        points={points}
        fill="none"
        stroke="#ffcc00"
        strokeWidth={1.2}
        strokeOpacity={0.25}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PulseDot() {
  return (
    <span className="relative inline-flex h-2 w-2">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]" />
    </span>
  );
}

function MiniProgressBar({ pct }: { pct: number }) {
  return (
    <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-tactical-border/30 overflow-hidden">
      <div
        className="h-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.6)]"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function LeafWatermark() {
  return (
    <>
      <Leaf className="absolute -bottom-3 -right-3 h-20 w-20 text-green-400/[0.04] pointer-events-none rotate-12" />
      <div className="absolute inset-0 rounded-sm border border-green-400/0 animate-[breathe_3s_ease-in-out_infinite] pointer-events-none" />
    </>
  );
}

export default function DashboardStats() {
  const [mounted, setMounted] = useState(false);
  const [metrics, setMetrics] = useState<MetricData[]>([]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    async function fetchMetrics() {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const [
        { data: allDiags, error: diagErr },
        { data: allDispatches, error: dispatchErr },
        { data: recentDiags, error: recentErr },
      ] = await Promise.all([
        supabasePublic
          .from("traffic_diagnostics")
          .select("severity, created_at, est_carbon_emission, est_economic_loss")
          .order("created_at", { ascending: false })
          .limit(500),
        supabasePublic.from("dispatch_orders").select("status").limit(500),
        supabasePublic
          .from("traffic_diagnostics")
          .select("severity")
          .order("created_at", { ascending: true })
          .limit(16),
      ]);

      if (diagErr) console.error("[Dashboard] 诊断数据查询失败:", diagErr);
      if (dispatchErr)
        console.error("[Dashboard] 工单数据查询失败:", dispatchErr);
      if (recentErr)
        console.error("[Dashboard] 趋势数据查询失败:", recentErr);

      type DiagRow = { severity: string; created_at: string; est_carbon_emission?: number; est_economic_loss?: number };
      type DispatchRow = { status: string };
      const diags = (allDiags ?? []) as DiagRow[];
      const dispatches = (allDispatches ?? []) as DispatchRow[];
      const recent = (recentDiags ?? []) as { severity: string }[];

      const todayDiags = diags.filter(
        (d: DiagRow) => new Date(d.created_at) >= todayStart
      );

      const highToday = todayDiags.filter((d: DiagRow) => d.severity === "HIGH").length;
      const mediumToday = todayDiags.filter(
        (d: DiagRow) => d.severity === "MEDIUM"
      ).length;
      const lowToday = todayDiags.filter((d: DiagRow) => d.severity === "LOW").length;
      const totalToday = todayDiags.length;

      let congestionIndex = 0;
      if (totalToday > 0) {
        congestionIndex =
          (highToday * 8.5 + mediumToday * 6 + lowToday * 3) / totalToday;
      }
      congestionIndex = Math.min(Math.round(congestionIndex * 10) / 10, 10);

      const resolved = dispatches.filter((d: DispatchRow) => d.status === "RESOLVED").length;
      const closureRate =
        dispatches.length > 0
          ? Math.round((resolved / dispatches.length) * 1000) / 10
          : 0;

      const totalCarbon = diags.reduce(
        (sum: number, d: DiagRow) => sum + (d.est_carbon_emission ?? 0),
        0
      );
      const totalLoss = diags.reduce(
        (sum: number, d: DiagRow) => sum + (d.est_economic_loss ?? 0),
        0
      );

      const severityMap: Record<string, number> = {
        LOW: 30,
        MEDIUM: 55,
        HIGH: 78,
      };
      const sparklineData =
        recent.length > 0
          ? recent.map((d: { severity: string }) => severityMap[d.severity] ?? 45)
          : [30, 45, 35, 50, 42, 55, 48, 60, 52, 65, 58, 70, 62, 75, 68, 78];

      const data: MetricData[] = [
        {
          label: "全局微循环拥堵指数",
          value: congestionIndex,
          unit: "/ 10",
          decimals: 1,
          colorClass: "text-alert-yellow",
          glowClass: "tactical-text-glow-yellow",
          subText: (
            <span className="inline-flex items-center gap-1 rounded-sm bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-400">
              今日诊断 {totalToday} 起
            </span>
          ),
          icon: Activity,
          decoration: "sparkline",
          sparklineData,
        },
        {
          label: "今日感知异常事件",
          value: totalToday,
          unit: "起",
          decimals: 0,
          colorClass: "text-emerald-400",
          subText: (
            <span className="text-[10px] text-tactical-text/70 font-mono">
              其中高优先级待办{" "}
              <span className="text-danger-red font-bold">{highToday}</span> 起
            </span>
          ),
          icon: AlertTriangle,
          decoration: "ping",
        },
        {
          label: "战术工单闭环率",
          value: closureRate,
          unit: "%",
          decimals: 1,
          colorClass: "text-cyan-400",
          subText: (
            <span className="text-[10px] text-tactical-text/70 font-mono">
              累计调度工单 {dispatches.length} 起
            </span>
          ),
          icon: CheckCircle2,
          decoration: "progress",
          progressPct: closureRate,
        },
        {
          label: "ESG 累计减碳效能",
          value: Math.round(totalCarbon),
          unit: "kg",
          decimals: 0,
          colorClass: "text-green-400",
          subText: (
            <span className="text-[10px] text-tactical-text/70 font-mono">
              累计挽回经济损失 ¥{Math.round(totalLoss).toLocaleString()}
            </span>
          ),
          icon: Leaf,
          decoration: "leaf",
        },
      ];

      setMetrics(data);
    }

    fetchMetrics();
  }, []);

  if (metrics.length === 0) {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="tactical-panel corner-accent relative overflow-hidden p-4 animate-pulse"
          >
            <div className="h-4 bg-slate-800/50 rounded-sm w-2/3 mb-3" />
            <div className="h-8 bg-slate-800/50 rounded-sm w-1/2" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {metrics.map((metric, idx) => {
        const Icon = metric.icon;

        return (
          <div
            key={metric.label}
            className={`tactical-panel corner-accent relative overflow-hidden p-4 transition-all duration-500 ${
              mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
            }`}
            style={{ transitionDelay: `${idx * 80}ms` }}
          >

            {metric.decoration === "sparkline" && metric.sparklineData && (
              <Sparkline data={metric.sparklineData} />
            )}
            {metric.decoration === "leaf" && <LeafWatermark />}
            {metric.decoration === "progress" &&
              metric.progressPct !== undefined && (
                <MiniProgressBar pct={metric.progressPct} />
              )}

            <div className="flex items-start justify-between relative z-10">
              <div className="flex items-center gap-2">
                <Icon className="h-3.5 w-3.5 text-tactical-text" />
                <span className="tactical-text-dim">{metric.label}</span>
              </div>
              {metric.decoration === "ping" && <PulseDot />}
            </div>

            <div className="mt-3 flex items-baseline gap-1.5 relative z-10">
              <span
                className={`text-2xl font-bold tracking-tight font-mono ${metric.colorClass} ${
                  metric.glowClass || ""
                }`}
              >
                {mounted ? (
                  <AnimatedNumber
                    value={metric.value}
                    decimals={metric.decimals}
                  />
                ) : (
                  "0"
                )}
              </span>
              <span className="text-xs text-tactical-text font-mono">
                {metric.unit}
              </span>
            </div>

            <div className="mt-1.5 relative z-10">{metric.subText}</div>
          </div>
        );
      })}
    </div>
  );
}
