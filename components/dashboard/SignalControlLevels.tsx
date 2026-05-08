"use client";

import { useState } from "react";
import { Gauge, Brain, Cpu } from "lucide-react";

const LEVELS = [
  {
    id: "webster",
    name: "L1 · Webster 基础配时",
    icon: Gauge,
    description: "基于流量统计的最优周期 + 绿信比。适用于稳态交通。",
    cycleSeconds: 90,
    greenSplit: "南北 40秒 / 东西 35秒",
    delayEstimate: 43.5,
    vehiclesServed: 19524,
    color: "text-blue-400",
    bgColor: "bg-blue-400/10",
    borderColor: "border-blue-400/30",
  },
  {
    id: "scenario",
    name: "L2 · 场景引擎覆盖",
    icon: Cpu,
    description: "高峰/事故/特勤场景自动触发预设策略，覆盖 Webster 基础配时。",
    cycleSeconds: 120,
    greenSplit: "南北 60秒 / 东西 45秒（早高峰加权）",
    delayEstimate: 35.2,
    vehiclesServed: 20750,
    color: "text-amber-400",
    bgColor: "bg-amber-400/10",
    borderColor: "border-amber-400/30",
  },
  {
    id: "rl",
    name: "L3 · RL 自适应优化",
    icon: Brain,
    description: "625 状态强化学习持续优化，实时调整信号配时，超越预设策略。",
    cycleSeconds: 0,
    greenSplit: "动态（Q表推理）",
    delayEstimate: 32.0,
    vehiclesServed: 20715,
    color: "text-radar-green",
    bgColor: "bg-green-400/10",
    borderColor: "border-green-400/30",
  },
];

export default function SignalControlLevels() {
  const [activeLevel, setActiveLevel] = useState<string>("rl");

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] backdrop-blur-md p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Brain className="h-3.5 w-3.5 text-radar-green" />
        <span className="text-[11px] font-bold tracking-wider text-tactical-highlight">
          三级信控架构
        </span>
      </div>

      {/* 三级切换 */}
      <div className="flex gap-1 p-0.5 rounded-lg bg-white/5">
        {LEVELS.map((lvl) => {
          const Icon = lvl.icon;
          return (
            <button
              key={lvl.id}
              onClick={() => setActiveLevel(lvl.id)}
              className={`flex-1 py-1.5 px-2 rounded-md text-[9px] font-mono transition-colors ${
                activeLevel === lvl.id
                  ? `${lvl.bgColor} ${lvl.color}`
                  : "text-tactical-text/40 hover:text-tactical-text/70"
              }`}
            >
              <Icon className="h-3 w-3 mx-auto mb-0.5" />
              {lvl.id === "webster" ? "L1 基础配时" : lvl.id === "scenario" ? "L2 场景引擎" : "L3 强化学习"}
            </button>
          );
        })}
      </div>

      {/* 当前层级详情 */}
      {LEVELS.filter((l) => l.id === activeLevel).map((lvl) => {
        const Icon = lvl.icon;
        return (
          <div key={lvl.id} className={`rounded-lg border ${lvl.borderColor} ${lvl.bgColor} p-3 space-y-2`}>
            <div className="flex items-center gap-2">
              <Icon className={`h-4 w-4 ${lvl.color}`} />
              <span className={`text-[11px] font-bold ${lvl.color}`}>{lvl.name}</span>
            </div>
            <p className="text-[10px] text-tactical-text/60">{lvl.description}</p>

            <div className="grid grid-cols-2 gap-2 text-[10px]">
              {lvl.cycleSeconds > 0 ? (
                <>
                  <div>
                    <span className="text-tactical-text/40">周期</span>
                    <span className="font-mono text-tactical-text ml-1">{lvl.cycleSeconds}s</span>
                  </div>
                  <div>
                    <span className="text-tactical-text/40">绿信比</span>
                    <span className="font-mono text-tactical-text ml-1">{lvl.greenSplit}</span>
                  </div>
                </>
              ) : (
                <div className="col-span-2">
                  <span className="text-tactical-text/40">策略</span>
                  <span className="font-mono text-radar-green ml-1">{lvl.greenSplit}</span>
                </div>
              )}
              <div>
                <span className="text-tactical-text/40">延误</span>
                <span className={`font-mono ml-1 ${lvl.id === "rl" ? "text-radar-green" : "text-tactical-text"}`}>
                  {lvl.delayEstimate}s
                </span>
              </div>
              <div>
                <span className="text-tactical-text/40">服务量</span>
                <span className="font-mono text-tactical-text ml-1">{lvl.vehiclesServed.toLocaleString()}</span>
              </div>
            </div>

            {/* 性能对比条 */}
            {lvl.id !== "webster" && (
              <div className="flex items-center gap-2 text-[9px]">
                <span className="text-tactical-text/40">对比基础配时</span>
                <div className="flex-1 h-1 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-radar-green rounded-full"
                    style={{ width: `${Math.round((1 - lvl.delayEstimate / 43.5 /* Webster baseline */) * 100)}%` }}
                  />
                </div>
                <span className="text-radar-green font-mono">
                  +{Math.round((1 - lvl.delayEstimate / 43.5 /* Webster baseline */) * 100)}%
                </span>
              </div>
            )}
          </div>
        );
      })}

      {/* RL 训练证据 */}
      {activeLevel === "rl" && (
        <div className="text-[8px] text-tactical-text/30 font-mono space-y-0.5">
          <div>深度Q网络：双隐藏层 [16,16] + 梯度裁剪 + 双重DQN</div>
          <div>800 轮训练 | 经验池 1 万条 | 预热 512 步</div>
          <div>对比固定配时提升 63.7% | 对比韦伯斯特提升 96.4%</div>
        </div>
      )}
    </div>
  );
}
