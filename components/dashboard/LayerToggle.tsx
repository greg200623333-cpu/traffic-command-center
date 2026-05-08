"use client";

import { Layers, Eye, EyeOff } from "lucide-react";

interface LayerToggleProps {
  visibility: Record<string, boolean>;
  onChange: (key: string) => void;
}

const LAYER_LABELS: Record<string, string> = {
  heatmap: "拥堵热力图",
  arcs: "车流动线",
  columns: "排队柱状",
  scatter: "路口标记",
};

const LAYER_COLORS: Record<string, string> = {
  heatmap: "#ffcc00",
  arcs: "#34c5ee",
  columns: "#ff6633",
  scatter: "#00ff88",
};

export default function LayerToggle({ visibility, onChange }: LayerToggleProps) {
  return (
    <div className="absolute top-2 right-2 z-20 rounded-lg border border-white/10 bg-[#0D1117]/90 backdrop-blur-md p-2 space-y-1 min-w-[120px]">
      <div className="flex items-center gap-1.5 px-1 pb-1 mb-1 border-b border-white/5">
        <Layers className="h-3 w-3 text-tactical-text/50" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-tactical-text/50">
          图层控制
        </span>
      </div>
      {Object.entries(LAYER_LABELS).map(([key, label]) => (
        <button
          key={key}
          onClick={() => onChange(key)}
          className={`flex items-center gap-2 w-full rounded px-1.5 py-1 text-[10px] transition-all ${
            visibility[key] ? "text-tactical-highlight" : "text-tactical-text/30 line-through"
          }`}
        >
          <span
            className="h-2 w-2 rounded-full flex-shrink-0"
            style={{ backgroundColor: LAYER_COLORS[key], opacity: visibility[key] ? 1 : 0.3 }}
          />
          {label}
          {visibility[key]
            ? <Eye className="h-2.5 w-2.5 ml-auto text-radar-green/60" />
            : <EyeOff className="h-2.5 w-2.5 ml-auto text-tactical-text/20" />
          }
        </button>
      ))}
    </div>
  );
}
