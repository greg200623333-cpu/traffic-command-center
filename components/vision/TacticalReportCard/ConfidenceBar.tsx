"use client";

import { useEffect, useState } from "react";

export default function ConfidenceBar({ value }: { value: number }) {
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setWidth(value), 100);
    return () => clearTimeout(timer);
  }, [value]);

  let colorClass = "bg-radar-green";
  if (value < 70) colorClass = "bg-danger-red";
  else if (value < 85) colorClass = "bg-alert-yellow";

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] text-tactical-text uppercase tracking-wider">
          置信度
        </span>
        <span className="text-xs font-bold text-tactical-highlight">
          {value.toFixed(1)}%
        </span>
      </div>
      <div className="h-1.5 w-full bg-tactical-border overflow-hidden rounded-sm">
        <div
          className={`h-full ${colorClass} transition-all duration-1000 ease-out`}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}
