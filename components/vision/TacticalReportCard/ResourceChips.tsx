"use client";

import { Package } from "lucide-react";

export default function ResourceChips({ items }: { items?: string[] }) {
  if (!items || items.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item, idx) => (
        <span
          key={idx}
          className="inline-flex items-center gap-1.5 rounded-sm border border-radar-green/30 bg-radar-green/10 px-2 py-1 text-[10px] font-bold text-radar-green uppercase tracking-wider"
        >
          <Package className="h-3 w-3" />
          {item}
        </span>
      ))}
    </div>
  );
}
