"use client";

import { useMemo } from "react";
import {
  Coins,
  TrendingDown,
  Users,
  Fuel,
  Leaf,
  ShieldCheck,
  Building2,
  ArrowUpRight,
} from "lucide-react";
import type { DiagnosisReport } from "@/lib/types";
import { calculateUnitEconomics } from "./unit-economics";
import AnimatedNumber from "./AnimatedNumber";

export default function ESGMetricsPanel({
  report,
}: {
  report: DiagnosisReport;
}) {
  const ue = useMemo(() => calculateUnitEconomics(report), [report]);

  return (
    <div className="mt-6 space-y-4">

      <div className="flex items-center gap-2">
        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-emerald-500/20 to-transparent" />
        <div className="flex items-center gap-2">
          <Coins className="w-4 h-4 text-emerald-400" />
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">
            单位经济学 & ESG 效能推演
          </span>
        </div>
        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-emerald-500/20 to-transparent" />
      </div>

      <div className="border border-white/5 bg-slate-900/40 backdrop-blur-md rounded-lg overflow-hidden">
        <div className="border-b border-white/5 px-4 py-2.5 flex items-center gap-2">
          <Coins className="w-3.5 h-3.5 text-alert-yellow" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-alert-yellow">
            单次诊断社会经济综合效益
          </span>
          <span className="text-[9px] text-tactical-text/40 font-mono ml-auto">
            {ue.affectedVehicles} 车 · {ue.delayMinutes} min 延误
          </span>
        </div>

        <div className="grid grid-cols-2 gap-px bg-white/[0.02]">

          <div className="p-3 bg-black/30">
            <div className="flex items-center gap-1.5 mb-1">
              <TrendingDown className="w-3 h-3 text-emerald-400" />
              <span className="text-[10px] text-slate-400">公共经济折损挽回</span>
            </div>
            <div className="font-mono text-lg font-bold text-emerald-400">
              <AnimatedNumber value={ue.estimatedSavingsYuan} prefix="¥" />
            </div>
            <div className="text-[8px] text-slate-500 mt-0.5">
              时间价值 ¥50/h/车 × 次生系数 1.2
            </div>
          </div>

          <div className="p-3 bg-black/30">
            <div className="flex items-center gap-1.5 mb-1">
              <Users className="w-3 h-3 text-blue-400" />
              <span className="text-[10px] text-slate-400">警力成本节省</span>
            </div>
            <div className="font-mono text-lg font-bold text-blue-400">
              <AnimatedNumber value={ue.laborCostSavedYuan} prefix="¥" />
            </div>
            <div className="text-[8px] text-slate-500 mt-0.5">
              ¥200/15min × {Math.ceil(ue.delayMinutes / 15)} 单元
            </div>
          </div>

          <div className="p-3 bg-black/30">
            <div className="flex items-center gap-1.5 mb-1">
              <Fuel className="w-3 h-3 text-orange-400" />
              <span className="text-[10px] text-slate-400">燃油浪费避免</span>
            </div>
            <div className="font-mono text-lg font-bold text-orange-400">
              <AnimatedNumber value={ue.fuelWastePreventedYuan} prefix="¥" />
            </div>
            <div className="text-[8px] text-slate-500 mt-0.5">
              {ue.affectedVehicles} 车 × {ue.delayMinutes}min × 0.05L × ¥8/L
            </div>
          </div>

          <div className="p-3 bg-black/30">
            <div className="flex items-center gap-1.5 mb-1">
              <Leaf className="w-3 h-3 text-orange-400" />
              <span className="text-[10px] text-slate-400">无效碳排 (未干预)</span>
            </div>
            <div className="font-mono text-lg font-bold text-orange-400">
              <AnimatedNumber value={ue.estimatedCarbonKg} decimals={2} suffix=" kg" />
            </div>
            <div className="text-[8px] text-slate-500 mt-0.5">
              怠速排放因子 0.8 kg CO₂/h
            </div>
          </div>
        </div>

        <div className="border-t border-emerald-500/10 px-4 py-2.5 flex items-center justify-between bg-emerald-500/[0.02]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
              单次综合效益
            </span>
          </div>
          <span className="font-mono text-xl font-bold text-emerald-400 drop-shadow-[0_0_8px_rgba(16,185,129,0.4)]">
            <AnimatedNumber value={ue.totalBenefitYuan} prefix="¥" />
          </span>
        </div>
      </div>

      <div className="border border-white/5 bg-slate-900/40 backdrop-blur-md rounded-lg overflow-hidden">
        <div className="border-b border-white/5 px-4 py-2.5 flex items-center gap-2">
          <Building2 className="w-3.5 h-3.5 text-blue-400" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-blue-400">
            单路口年化推演
          </span>
          <span className="text-[9px] text-tactical-text/40 font-mono ml-auto">
            10 次/天 × 365 天
          </span>
        </div>

        <div className="grid grid-cols-3 gap-px bg-white/[0.02]">
          <div className="p-3 bg-black/30 text-center">
            <div className="text-[9px] text-slate-500 mb-1 uppercase tracking-wider">年化经济效益</div>
            <div className="font-mono text-base font-bold text-emerald-400">
              <AnimatedNumber value={Math.round(ue.annualProjectionYuan / 10000 * 10) / 10} decimals={1} suffix=" 万" />
            </div>
          </div>
          <div className="p-3 bg-black/30 text-center">
            <div className="text-[9px] text-slate-500 mb-1 uppercase tracking-wider">年减碳排</div>
            <div className="font-mono text-base font-bold text-orange-400">
              <AnimatedNumber value={ue.carbonTonsPerYear} decimals={2} suffix=" 吨" />
            </div>
          </div>
          <div className="p-3 bg-black/30 text-center">
            <div className="text-[9px] text-slate-500 mb-1 uppercase tracking-wider">年省警力</div>
            <div className="font-mono text-base font-bold text-blue-400">
              <AnimatedNumber value={ue.laborHoursSavedPerYear} suffix=" h" />
            </div>
          </div>
        </div>

        <div className="border-t border-white/5 px-4 py-2.5 bg-black/20">
          <div className="flex items-center gap-2 text-[9px] text-slate-500">
            <ArrowUpRight className="w-3 h-3 text-slate-500" />
            <span>
              等效于种植 <span className="text-orange-400 font-mono">{Math.round(ue.carbonTonsPerYear * 45)}</span> 棵冷杉、
              释放 <span className="text-blue-400 font-mono">{(ue.laborHoursSavedPerYear / 2000).toFixed(1)}</span> 名全职警员、
              覆盖 <span className="text-emerald-400 font-mono">{Math.round(ue.annualProjectionYuan / 50000)}</span> 个路口的 SaaS 订阅成本
            </span>
          </div>
        </div>
      </div>

    </div>
  );
}
