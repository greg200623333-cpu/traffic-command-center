"use client";

import { useCallback, useEffect, useState } from "react";
import {
  LayoutDashboard,
  ChevronRight,
  BarChart3,
  TrendingUp,
  Zap,
  Hash,
  Radio,
  Activity,
  AlertCircle,
} from "lucide-react";

interface UsageSummary {
  totalPrompt: number;
  totalCompletion: number;
  totalTokens: number;
  todayTokens: number;
  totalCalls: number;
  todayCalls: number;
}

interface KeyUsage {
  agency: string;
  total: number;
  count: number;
}

interface DailyUsage {
  date: string;
  tokens: number;
}

function StatusLight({ status }: { status: "green" | "yellow" | "red" }) {
  const colors = {
    green: "bg-radar-green shadow-[0_0_6px_#00ff88aa]",
    yellow: "bg-alert-yellow shadow-[0_0_6px_#ffcc00aa]",
    red: "bg-danger-red shadow-[0_0_6px_#ff3366aa]",
  };
  return (
    <span className="relative inline-flex h-2 w-2">
      <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${colors[status]}`} />
      <span className={`relative inline-flex h-2 w-2 rounded-full ${colors[status]}`} />
    </span>
  );
}

function TacticalBarChart({ daily }: { daily: DailyUsage[] }) {
  const maxDaily = Math.max(...daily.map((d) => d.tokens), 1);

  return (
    <div className="flex items-end gap-3 h-44 px-2">
      {daily.map((d) => {
        const heightPercent = Math.max((d.tokens / maxDaily) * 100, 4);
        const isHigh = heightPercent > 70;
        return (
          <div key={d.date} className="flex-1 flex flex-col items-center gap-1.5">
            <div className="text-[9px] text-tactical-text/60 font-mono h-4 flex items-end">
              {d.tokens > 0 ? d.tokens.toLocaleString() : "—"}
            </div>
            <div className="w-full bg-tactical-border/30 rounded-sm overflow-hidden relative h-28">
              <div
                className={`absolute bottom-0 left-0 right-0 rounded-sm transition-all duration-700 ${
                  isHigh
                    ? "bg-gradient-to-t from-radar-green/70 to-radar-green/30"
                    : "bg-gradient-to-t from-radar-green/40 to-radar-green/15"
                }`}
                style={{ height: `${heightPercent}%` }}
              />

              {isHigh && (
                <div className="absolute top-0 left-0 right-0 h-px bg-radar-green/50" />
              )}
            </div>
            <div className="text-[9px] text-tactical-text/40 font-mono">
              {d.date.slice(5)}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function UsagePage() {
  const [summary, setSummary] = useState<UsageSummary | null>(null);
  const [byKey, setByKey] = useState<KeyUsage[]>([]);
  const [daily, setDaily] = useState<DailyUsage[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchUsage = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/console/usage");
      const json = await res.json();
      setSummary(json.summary);
      setByKey(json.byKey ?? []);
      setDaily(json.daily ?? []);
    } catch (err) {
      console.error("[Usage] 加载失败:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsage();
  }, [fetchUsage]);

  const statCards = summary
    ? [
        {
          label: "累计 Token 消耗",
          value: summary.totalTokens.toLocaleString(),
          sub: `Prompt ${summary.totalPrompt.toLocaleString()} / Completion ${summary.totalCompletion.toLocaleString()}`,
          icon: BarChart3,
          border: "border-radar-green/30",
          bg: "bg-radar-green/10",
          text: "text-radar-green",
          glow: "crt-glow",
          status: "green" as const,
        },
        {
          label: "今日 Token 消耗",
          value: summary.todayTokens.toLocaleString(),
          sub: `${summary.todayCalls} 次调用`,
          icon: TrendingUp,
          border: "border-alert-yellow/30",
          bg: "bg-alert-yellow/10",
          text: "text-alert-yellow",
          glow: "crt-glow-yellow",
          status: "yellow" as const,
        },
        {
          label: "累计调用次数",
          value: summary.totalCalls.toLocaleString(),
          sub: "全平台诊断请求总量",
          icon: Hash,
          border: "border-blue-400/30",
          bg: "bg-blue-400/10",
          text: "text-blue-400",
          glow: "",
          status: "green" as const,
        },
      ]
    : [];

  return (
    <div className="space-y-6">

      <div className="flex items-center gap-2 text-xs text-tactical-text">
        <LayoutDashboard className="h-3 w-3" />
        <span className="uppercase tracking-wider">开发者控制台</span>
        <ChevronRight className="h-3 w-3" />
        <span className="font-bold text-tactical-highlight tracking-wider">用量分析</span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {loading &&
          Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="tactical-panel corner-accent p-4 border border-tactical-border animate-pulse"
            >
              <div className="h-8 w-8 rounded-sm bg-tactical-border mb-3" />
              <div className="h-4 w-24 bg-tactical-border rounded" />
            </div>
          ))}
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`tactical-panel corner-accent p-4 border ${card.border} ${card.glow} transition-all hover:border-opacity-60`}
            >
              <div className="flex items-center gap-3">
                <div className={`flex h-8 w-8 items-center justify-center rounded-sm ${card.bg}`}>
                  <Icon className={`h-4 w-4 ${card.text}`} />
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-tactical-text/50">
                    {card.label}
                  </div>
                  <div className="text-lg font-bold font-mono text-tactical-highlight">
                    {card.value}
                  </div>
                </div>
                <div className="ml-auto">
                  <StatusLight status={card.status} />
                </div>
              </div>
              <div className="mt-2 text-[10px] text-tactical-text/40 font-mono">
                {card.sub}
              </div>
            </div>
          );
        })}
      </div>

      <div className="tactical-panel corner-accent overflow-hidden">
        <div className="border-b border-tactical-border/60 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-radar-green" />
            <span className="text-xs font-bold uppercase tracking-widest text-radar-green">
              近 7 天 Token 消耗趋势
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Activity className="h-3 w-3 text-tactical-text/40" />
            <span className="text-[9px] text-tactical-text/40 font-mono">LIVE</span>
          </div>
        </div>
        <div className="p-4">
          {daily.length > 0 ? (
            <TacticalBarChart daily={daily} />
          ) : (
            <div className="h-44 flex items-center justify-center text-tactical-text/30 text-xs gap-2">
              <AlertCircle className="h-4 w-4" />
              暂无数据
            </div>
          )}
        </div>
      </div>

      <div className="tactical-panel corner-accent overflow-hidden">
        <div className="border-b border-tactical-border/60 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-alert-yellow" />
            <span className="text-xs font-bold uppercase tracking-widest text-alert-yellow">
              按 API Key 消耗排行
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Radio className="h-3 w-3 text-tactical-text/40" />
            <span className="text-[9px] text-tactical-text/40 font-mono">AGGREGATED</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-tactical-panel/50 text-tactical-text/60">
              <tr>
                <th className="px-4 py-2.5 font-medium uppercase tracking-wider">API Key</th>
                <th className="px-4 py-2.5 font-medium uppercase tracking-wider">调用次数</th>
                <th className="px-4 py-2.5 font-medium uppercase tracking-wider">Token 消耗</th>
                <th className="px-4 py-2.5 font-medium uppercase tracking-wider text-right">占比</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-tactical-border/40">
              {byKey.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-tactical-text/40">
                    暂无数据
                  </td>
                </tr>
              )}
              {byKey.map((item) => {
                const totalAll = summary?.totalTokens || 1;
                const pct = ((item.total / totalAll) * 100).toFixed(1);
                const pctNum = Number(pct);
                return (
                  <tr key={item.agency} className="tactical-row-hover">
                    <td className="px-4 py-3 font-mono text-tactical-highlight">
                      <div className="flex items-center gap-2">
                        <StatusLight status={pctNum > 50 ? "red" : pctNum > 20 ? "yellow" : "green"} />
                        {item.agency}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-tactical-text">{item.count}</td>
                    <td className="px-4 py-3 font-mono text-tactical-highlight">
                      {item.total.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <div className="w-16 h-1.5 rounded-full bg-tactical-border overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              pctNum > 50
                                ? "bg-danger-red/70"
                                : pctNum > 20
                                ? "bg-alert-yellow/70"
                                : "bg-radar-green/70"
                            }`}
                            style={{ width: `${Math.min(pctNum, 100)}%` }}
                          />
                        </div>
                        <span className="text-[10px] text-tactical-text/60 w-10 text-right font-mono">
                          {pct}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
