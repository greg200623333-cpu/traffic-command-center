"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Play, Pause, SkipBack, SkipForward, Clock } from "lucide-react";

interface TimeSliderProps {
  minHour?: number;
  maxHour?: number;
  currentHour?: number;
  isPlaying?: boolean;
  onTimeChange?: (hour: number) => void;
  onPlayToggle?: () => void;
}

export default function TimeSlider({
  minHour = 0, maxHour = 23, currentHour = 12,
  isPlaying = false, onTimeChange, onPlayToggle,
}: TimeSliderProps) {
  const [hour, setHour] = useState(currentHour);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setHour(currentHour);
  }, [currentHour]);

  const startPlay = useCallback(() => {
    if (intervalRef.current) return;
    intervalRef.current = setInterval(() => {
      setHour((prev) => {
        const next = (prev + 1) % 24;
        onTimeChange?.(next);
        return next;
      });
    }, 2000);
    onPlayToggle?.();
  }, [onPlayToggle, onTimeChange]);

  const stopPlay = useCallback(() => {
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
    onPlayToggle?.();
  }, [onPlayToggle]);

  useEffect(() => () => { if (intervalRef.current) clearInterval(intervalRef.current); }, []);

  const handleSlider = (e: React.ChangeEvent<HTMLInputElement>) => {
    const h = parseInt(e.target.value);
    setHour(h);
    stopPlay();
    onTimeChange?.(h);
  };

  const fmt = (h: number) => `${h.toString().padStart(2, "0")}:00`;

  return (
    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 rounded-lg border border-white/10 bg-[#0D1117]/90 backdrop-blur-md px-4 py-2 min-w-[360px]">
      <button
        onClick={() => { setHour((h) => { const nh = h === 0 ? 23 : h - 1; onTimeChange?.(nh); return nh; }); stopPlay(); }}
        className="p-1 rounded hover:bg-white/5 text-tactical-text/60 hover:text-tactical-text transition-colors"
        title="前一时段"
      >
        <SkipBack className="h-3 w-3" />
      </button>

      <button
        onClick={isPlaying ? stopPlay : startPlay}
        className="p-1 rounded hover:bg-white/5 text-radar-green hover:text-radar-green/80 transition-colors"
        title={isPlaying ? "暂停播放" : "自动播放"}
      >
        {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
      </button>

      <button
        onClick={() => { setHour((h) => { const nh = (h + 1) % 24; onTimeChange?.(nh); return nh; }); stopPlay(); }}
        className="p-1 rounded hover:bg-white/5 text-tactical-text/60 hover:text-tactical-text transition-colors"
        title="后一时段"
      >
        <SkipForward className="h-3 w-3" />
      </button>

      <div className="flex-1 relative">
        <input
          type="range" min={minHour} max={maxHour} value={hour}
          onChange={handleSlider}
          className="w-full h-1.5 appearance-none bg-white/10 rounded-full outline-none cursor-pointer
            [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3
            [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-radar-green [&::-webkit-slider-thumb]:shadow-[0_0_8px_#00ff8866]"
        />
        <div className="flex justify-between mt-0.5 text-[8px] text-tactical-text/30 font-mono">
          {[0, 6, 12, 18, 23].map((h) => (
            <span key={h}>{fmt(h)}</span>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-1.5 text-xs text-tactical-highlight font-mono min-w-[48px]">
        <Clock className="h-3 w-3 text-radar-green/60" />
        <span>{fmt(hour)}</span>
      </div>
    </div>
  );
}
