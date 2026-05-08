"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Zap,
  BrainCircuit,
  ArrowRight,
  FileText,
  AlertTriangle,
  BookOpen,
  ChevronRight,
  LayoutDashboard,
  Activity,
  Key,
  BarChart3,
  Radio,
  Cpu,
  Gauge,
} from "lucide-react";
import { supabasePublic } from "@/lib/supabaseClient";

function StatsBar() {
  const [stats, setStats] = useState({
    todayDiagnoses: 0,
    activeKeys: 0,
    totalTokens: 0,
  });

  useEffect(() => {
    async function fetchStats() {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const { count: todayCount } = await supabasePublic
        .from("traffic_diagnostics")
        .select("*", { count: "exact", head: true })
        .gte("created_at", today.toISOString());

      let keysCount = 0;
      try {
        const keysRes = await fetch("/api/console/keys");
        if (keysRes.ok) {
          const keysJson = await keysRes.json();
          keysCount = (keysJson.keys ?? []).filter((k: { status: string }) => k.status === "active").length;
        }
      } catch {}

      const { data: tokenData } = await supabasePublic
        .from("traffic_diagnostics")
        .select("total_tokens")
        .order("created_at", { ascending: false })
        .limit(1000);

      const totalTokens =
        tokenData?.reduce((sum: number, row: { total_tokens?: number }) => sum + (row.total_tokens || 0), 0) || 0;

      setStats({
        todayDiagnoses: todayCount || 0,
        activeKeys: keysCount || 0,
        totalTokens,
      });
    }
    fetchStats();
  }, []);

  const items = [
    {
      label: "今日诊断次数",
      value: stats.todayDiagnoses,
      icon: Activity,
      border: "border-radar-green/30",
      bg: "bg-radar-green/10",
      text: "text-radar-green",
      glow: "crt-glow",
      pulse: true,
    },
    {
      label: "活跃 API 密钥",
      value: stats.activeKeys,
      icon: Key,
      border: "border-alert-yellow/30",
      bg: "bg-alert-yellow/10",
      text: "text-alert-yellow",
      glow: "crt-glow-yellow",
      pulse: false,
    },
    {
      label: "累计 Token 消耗",
      value: stats.totalTokens.toLocaleString(),
      icon: BarChart3,
      border: "border-blue-400/30",
      bg: "bg-blue-400/10",
      text: "text-blue-400",
      glow: "",
      pulse: false,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <div
            key={item.label}
            className={`tactical-panel corner-accent p-4 flex items-center gap-3 border ${item.border} ${item.glow} transition-all hover:border-opacity-60`}
          >
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-sm ${item.bg}`}
            >
              <Icon className={`h-4 w-4 ${item.text}`} />
              {item.pulse && (
                <span className="absolute inline-flex h-2 w-2 animate-ping rounded-full bg-radar-green opacity-60" />
              )}
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-tactical-text/50">
                {item.label}
              </div>
              <div className="text-lg font-bold font-mono text-tactical-highlight">
                {item.value}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function MiniSparkline({ color }: { color: string }) {
  const data = [20, 35, 28, 45, 38, 55, 48, 62, 58, 70, 65, 78];
  const width = 80;
  const height = 24;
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

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="opacity-50"
    >
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth={1}
        strokeOpacity={0.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const ENGINE_CARDS = [
  {
    id: "turbo",
    name: "数脉 Vision-Turbo",
    tag: "低延迟路侧协同版",
    desc: "面向实时路侧边缘计算场景优化，主打毫秒级异常捕捉与瞬时信号干预建议。适用于高架匝道、隧道出入口等高周转路段。",
    highlight: "50ms 级首帧响应",
    color: "#00ff88",
    colorClass: "radar-green",
    gradient: "from-radar-green/10 via-transparent to-transparent",
    border: "border-radar-green/20",
    icon: Zap,
    perf: 94.2,
    qps: 120,
    uptime: 99.97,
  },
  {
    id: "pro",
    name: "数脉 Vision-Pro",
    tag: "高保真全域推理版",
    desc: "基于 glm-4v-plus 的多模态深度推演引擎，支持 EXIF 时空融合、次生风险链式推演与战术资源自动编排。适用于城市核心区重大活动保障。",
    highlight: "EXIF 融合 + 次生风险推演",
    color: "#ffcc00",
    colorClass: "alert-yellow",
    gradient: "from-alert-yellow/10 via-transparent to-transparent",
    border: "border-alert-yellow/20",
    icon: BrainCircuit,
    perf: 91.8,
    qps: 45,
    uptime: 99.95,
  },
];

const COLOR_STYLES = {
  "radar-green": {
    text: "text-radar-green",
    bgLight: "bg-radar-green/10",
    bgLighter: "bg-radar-green/5",
    border: "border-radar-green/20",
    gradient: "from-radar-green/10 via-transparent to-transparent",
  },
  "alert-yellow": {
    text: "text-alert-yellow",
    bgLight: "bg-alert-yellow/10",
    bgLighter: "bg-alert-yellow/5",
    border: "border-alert-yellow/20",
    gradient: "from-alert-yellow/10 via-transparent to-transparent",
  },
};

function EngineCards() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {ENGINE_CARDS.map((card) => {
        const Icon = card.icon;
        const cs = COLOR_STYLES[card.colorClass as keyof typeof COLOR_STYLES]!;
        return (
          <div
            key={card.id}
            className={`tactical-panel corner-accent relative overflow-hidden border ${cs.border} bg-gradient-to-br ${cs.gradient} p-5 transition-all hover:border-opacity-80`}
          >

            <div
              className="absolute top-0 left-0 right-0 h-px opacity-40"
              style={{
                background: `linear-gradient(90deg, transparent, ${card.color}, transparent)`,
              }}
            />

            <div className="flex items-start justify-between relative">
              <div className="flex items-center gap-2">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-sm border ${cs.border} ${cs.bgLight}`}
                >
                  <Icon className={`h-4 w-4 ${cs.text}`} />
                </div>
                <div>
                  <div className="text-sm font-bold text-tactical-highlight">
                    {card.name}
                  </div>
                  <div className={`text-[10px] uppercase tracking-wider ${cs.text}`}>
                    {card.tag}
                  </div>
                </div>
              </div>
              <span
                className={`rounded-sm border ${cs.border} ${cs.bgLighter} px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${cs.text}`}
              >
                {card.highlight}
              </span>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-tactical-text">
              {card.desc}
            </p>

            <div className="mt-4 flex items-center gap-4 text-[10px] font-mono text-tactical-text/50">
              <div className="flex items-center gap-1.5">
                <Cpu className="h-3 w-3" />
                <span className="text-tactical-highlight">{card.qps}</span>
                <span>QPS</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Gauge className="h-3 w-3" />
                <span className="text-tactical-highlight">{card.perf}%</span>
                <span>PERF</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Radio className="h-3 w-3" />
                <span className="text-tactical-highlight">{card.uptime}%</span>
                <span>可用</span>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between">
              <MiniSparkline color={card.color} />
              <Link
                href="/docs"
                className={`flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${cs.text} transition-opacity hover:opacity-80`}
              >
                接入指南
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function QuickLinks() {
  const links = [
    {
      icon: BookOpen,
      title: "API 参考文档",
      desc: "完整的 OpenAPI 接口规范与鉴权说明",
      href: "/docs",
    },
    {
      icon: AlertTriangle,
      title: "报错字典",
      desc: "常见状态码释义与排查手册",
      href: "/docs",
    },
    {
      icon: FileText,
      title: "更新日志",
      desc: "版本迭代记录与 Breaking Changes",
      href: "#",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {links.map((link) => {
        const Icon = link.icon;
        return (
          <Link
            key={link.title}
            href={link.href}
            className="group flex items-start gap-3 rounded-sm border border-tactical-border/60 bg-tactical-panel/40 p-3 transition-all hover:border-radar-green/30 hover:bg-radar-green/5 hover:shadow-[0_0_12px_rgba(0,255,136,0.06)]"
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-tactical-text/50 group-hover:text-radar-green transition-colors" />
            <div>
              <div className="text-xs font-medium text-tactical-highlight group-hover:text-radar-green transition-colors">
                {link.title}
              </div>
              <div className="mt-0.5 text-[10px] text-tactical-text/60">
                {link.desc}
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export default function ConsoleOverviewPage() {
  return (
    <div className="space-y-6">

      <div className="flex items-center gap-2 text-xs text-tactical-text">
        <LayoutDashboard className="h-3 w-3" />
        <span className="uppercase tracking-wider">开发者控制台</span>
        <ChevronRight className="h-3 w-3" />
        <span className="font-bold text-tactical-highlight tracking-wider">
          概览体验
        </span>
      </div>

      <section>
        <StatsBar />
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="h-px flex-1 bg-gradient-to-r from-transparent via-tactical-border to-transparent" />
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-tactical-text">
            核心引擎服务
          </span>
          <div className="h-px flex-1 bg-gradient-to-r from-transparent via-tactical-border to-transparent" />
        </div>
        <EngineCards />
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="h-px flex-1 bg-gradient-to-r from-transparent via-tactical-border to-transparent" />
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-tactical-text">
            快捷导航与资源
          </span>
          <div className="h-px flex-1 bg-gradient-to-r from-transparent via-tactical-border to-transparent" />
        </div>
        <QuickLinks />
      </section>
    </div>
  );
}
