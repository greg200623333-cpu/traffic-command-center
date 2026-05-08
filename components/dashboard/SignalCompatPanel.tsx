"use client";

import { useEffect, useState } from "react";
import { Cpu, Wifi, WifiOff, Thermometer, Clock } from "lucide-react";

interface SignalMachine {
  machineId: string;
  locationName: string;
  currentPlan: { cycleSeconds: number; planId: string };
  currentPhaseIndex: number;
  secondsInPhase: number;
  protocolVersion: string;
  online: boolean;
  temperature: number;
  uptimeHours: number;
}

export default function SignalCompatPanel() {
  const [machines, setMachines] = useState<SignalMachine[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMachine, setSelectedMachine] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/v1/signal-compat/machines");
        const json = await res.json();
        if (json.success) setMachines(json.data);
      } catch (e) { console.error("[SignalCompat] Fetch failed:", e instanceof Error ? e.message : e); }
      setLoading(false);
    }
    let interval = 10000;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      await load();
      timer = setTimeout(poll, interval);
      interval = Math.min(60000, interval * 1.5);  // exponential backoff up to 60s
    }
    load();
    timer = setTimeout(poll, interval);
    return () => clearTimeout(timer);
  }, []);

  const selected = machines.find((m) => m.machineId === selectedMachine);

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] backdrop-blur-md p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Cpu className="h-3.5 w-3.5 text-amber-400" />
        <span className="text-[11px] font-bold tracking-wider text-tactical-highlight">
          信号机协议兼容层
        </span>
      </div>

      {/* 信号机列表 */}
      <div className="space-y-1">
        {machines.map((m) => {
          const plan = m.currentPlan;
          const totalCycle = plan.cycleSeconds;
          const progressPct = (m.secondsInPhase / totalCycle) * 100;
          const phaseColor = m.currentPhaseIndex % 2 === 0 ? "bg-radar-green" : "bg-amber-400";

          return (
            <button
              key={m.machineId}
              onClick={() => setSelectedMachine(m.machineId)}
              className={`w-full text-left p-2 rounded-lg border transition-colors ${
                selectedMachine === m.machineId
                  ? "border-amber-400/40 bg-amber-400/5"
                  : "border-white/5 hover:border-white/10"
              }`}
            >
              <div className="flex items-center justify-between text-[10px]">
                <div className="flex items-center gap-2">
                  {m.online ? (
                    <Wifi className="h-3 w-3 text-radar-green" />
                  ) : (
                    <WifiOff className="h-3 w-3 text-rose-400" />
                  )}
                  <span className="text-tactical-text font-bold">{m.machineId}</span>
                  <span className="text-tactical-text/40">{m.protocolVersion}</span>
                </div>
                <div className="flex items-center gap-2 text-tactical-text/50">
                  <Thermometer className="h-3 w-3" />
                  <span>{m.temperature}°C</span>
                  <Clock className="h-3 w-3 ml-1" />
                  <span>{Math.floor(m.uptimeHours / 24)}d</span>
                </div>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <div className="flex-1 h-1 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${phaseColor}`}
                    style={{ width: `${Math.min(100, progressPct)}%` }}
                  />
                </div>
                <span className="text-[8px] font-mono text-tactical-text/50">
                  {plan.planId === "PLAN_PEAK_AM" ? "早高峰方案" : plan.planId === "PLAN_OFFPEAK" ? "平峰方案" : plan.planId === "PLAN_PEAK_PM" ? "晚高峰方案" : plan.planId} · {totalCycle}秒周期
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* 选中信号机详情 + NTCIP 通信 */}
      {selected && (
        <div className="border-t border-white/10 pt-2 space-y-1 text-[10px] font-mono">
          <div className="flex justify-between text-tactical-text/60">
            <span>配时方案: {selected.currentPlan.planId === "PLAN_PEAK_AM" ? "早高峰" : selected.currentPlan.planId === "PLAN_OFFPEAK" ? "平峰" : selected.currentPlan.planId === "PLAN_PEAK_PM" ? "晚高峰" : selected.currentPlan.planId}</span>
            <span>周期: {selected.currentPlan.cycleSeconds}秒</span>
          </div>
          <div className="flex justify-between text-tactical-text/60">
            <span>当前相位: {["南北绿", "南北黄", "东西绿", "东西黄"][selected.currentPhaseIndex % 4]}</span>
            <span>已过: {selected.secondsInPhase}秒</span>
          </div>
          <div className="text-[8px] text-tactical-text/40 mt-1 p-2 bg-black/20 rounded font-mono">
            {selected.protocolVersion === "NTCIP-1202" ? (
              <span className="text-radar-green">
                {'>'} 查询相位状态 {selected.machineId}{"\n"}
                {'>'} &lt;绿灯状态&gt;{selected.currentPhaseIndex % 2 === 0 ? "开" : "关"}&lt;/绿灯状态&gt;{"\n"}
                {'>'} &lt;周期计数&gt;{selected.currentPlan.cycleSeconds}&lt;/周期计数&gt;{"\n"}
              </span>
            ) : (
              <span className="text-amber-400">
                {'>'} 国标20999数据帧 {selected.machineId}{"\n"}
                {'>'} 帧头 A5A5 地址 {selected.machineId.slice(-4)}{"\n"}
                {'>'} 命令 0x01 长度 0x10 数据[32]{"\n"}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
