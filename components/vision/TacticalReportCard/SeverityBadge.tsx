"use client";

import { AlertTriangle } from "lucide-react";
import type { DiagnosisReport } from "@/lib/types";

export default function SeverityBadge({
  severity,
}: {
  severity: DiagnosisReport["severity"];
}) {
  const config = {
    clear: {
      text: "态势畅通",
      bg: "bg-radar-green/10",
      border: "border-radar-green/30",
      textColor: "text-radar-green",
    },
    congested: {
      text: "微循环缓行",
      bg: "bg-alert-yellow/10",
      border: "border-alert-yellow/30",
      textColor: "text-alert-yellow",
    },
    paralyzed: {
      text: "交通瘫痪",
      bg: "bg-danger-red/10",
      border: "border-danger-red/30",
      textColor: "text-danger-red",
    },
  };

  const c = config[severity];

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${c.bg} ${c.border} ${c.textColor}`}
    >
      <AlertTriangle className="h-3 w-3" />
      {c.text}
    </span>
  );
}
