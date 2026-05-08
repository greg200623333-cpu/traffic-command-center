"use client";

import { useEffect, useState } from "react";

interface ScanAnimationProps {
  phase: "scanning" | "analyzing";
}

export default function ScanAnimation({ phase }: ScanAnimationProps) {
  const [dots, setDots] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setDots((d) => (d + 1) % 4);
    }, 500);
    return () => clearInterval(interval);
  }, []);

  const phaseText = phase === "scanning" ? "正在读取路口实景信息" : "正在识别拥堵原因与疏导方案";
  const phaseSub =
    phase === "scanning"
      ? "第 1 步：分析照片中的车辆与信号灯..."
      : "第 2 步：生成战术建议...";

  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-tactical-bg/95 backdrop-blur-sm">
      <div className="relative h-48 w-72 scan-grid-dense overflow-hidden rounded-sm border border-radar-green/30">

        <div className="absolute left-0 right-0 h-px bg-radar-green shadow-[0_0_8px_#00ff88] animate-scan-line" />

        <div className="absolute left-2 top-2 h-4 w-4 border-l border-t border-radar-green/60" />
        <div className="absolute right-2 top-2 h-4 w-4 border-r border-t border-radar-green/60" />
        <div className="absolute bottom-2 left-2 h-4 w-4 border-b border-l border-radar-green/60" />
        <div className="absolute bottom-2 right-2 h-4 w-4 border-b border-r border-radar-green/60" />

        <div className="absolute left-2 top-1/2 -translate-y-1/2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={`y-${i}`}
              className="my-2 text-[8px] text-radar-green/40"
              style={{ opacity: Math.random() > 0.5 ? 0.6 : 0.2 }}
            >
              Y{i.toString().padStart(2, "0")}
            </div>
          ))}
        </div>

        <div className="absolute right-2 top-1/2 -translate-y-1/2 text-right">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={`x-${i}`}
              className="my-2 text-[8px] text-radar-green/40"
              style={{ opacity: Math.random() > 0.5 ? 0.6 : 0.2 }}
            >
              X{i.toString().padStart(2, "0")}
            </div>
          ))}
        </div>

        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="relative h-16 w-16">
            <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-radar-green/20" />
            <div className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-radar-green/20" />
            <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-radar-green/60" />
          </div>
        </div>

        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={`cell-${i}`}
            className="absolute h-4 w-4 border border-radar-green/30 bg-radar-dim animate-grid-pulse"
            style={{
              left: `${12 + Math.random() * 60}%`,
              top: `${12 + Math.random() * 60}%`,
              animationDelay: `${i * 0.4}s`,
            }}
          />
        ))}
      </div>

      <div className="mt-6 text-center">
        <div className="text-sm font-bold tracking-[0.2em] text-radar-green tactical-text-glow-green">
          {phaseText}
          {".".repeat(dots)}
        </div>
        <div className="mt-1 text-xs text-tactical-text">{phaseSub}</div>
      </div>

      <div className="mt-4 flex items-center gap-1">
        {Array.from({ length: 12 }).map((_, i) => (
          <div
            key={i}
            className="h-1 w-2 rounded-sm bg-radar-green/30"
            style={{
              animation: `pulseGlow 1.2s ease-in-out infinite`,
              animationDelay: `${i * 0.1}s`,
            }}
          />
        ))}
      </div>
    </div>
  );
}
