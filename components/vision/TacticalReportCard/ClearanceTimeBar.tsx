"use client";

import { useMemo } from "react";
import { Hourglass } from "lucide-react";

export default function ClearanceTimeBar({ timeStr }: { timeStr?: string }) {
  const parsed = useMemo(() => {
    if (!timeStr) return null;
    const match = timeStr.match(/(\d+)/);
    return match ? Number(match[1]) : null;
  }, [timeStr]);

  if (!parsed) return null;

  const max = 45;
  const pct = Math.min((parsed / max) * 100, 100);

  const colorClass =
    parsed <= 10
      ? "bg-radar-green"
      : parsed <= 20
        ? "bg-alert-yellow"
        : "bg-danger-red";

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] text-tactical-text uppercase tracking-wider flex items-center gap-1">
          <Hourglass className="h-3 w-3" />
          预计疏导耗时
        </span>
        <span className="text-xs font-bold text-tactical-highlight font-mono">
          {timeStr}
        </span>
      </div>
      <div className="h-1.5 w-full bg-tactical-border overflow-hidden rounded-sm">
        <div
          className={`h-full ${colorClass} transition-all duration-1000 ease-out`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
