"use client";

export default function PriorityBadge({ priority }: { priority: string }) {
  const config: Record<string, { text: string; color: string }> = {
    immediate: { text: "立即执行", color: "text-danger-red border-danger-red/40 bg-danger-red/10" },
    high: { text: "高优先级", color: "text-alert-yellow border-alert-yellow/40 bg-alert-yellow/10" },
    medium: { text: "中优先级", color: "text-tactical-text border-tactical-border bg-tactical-panel" },
    low: { text: "低优先级", color: "text-tactical-text/60 border-tactical-border bg-tactical-panel" },
  };

  const c = config[priority] || config.medium!;

  return (
    <span
      className={`inline-flex items-center rounded-sm border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${c.color}`}
    >
      {c.text}
    </span>
  );
}
