"use client";

import { useEffect, useRef, useState } from "react";
import {
  Crosshair, Timer, MapPin, BarChart3, AlertOctagon, Package,
  Send, Check, Loader2, AlertCircle, Shield, CheckCircle2,
} from "lucide-react";
import { DiagnosisReport, DispatchOrder, DispatchStatus } from "@/lib/types";
import { supabasePublic } from "@/lib/supabaseClient";
import { getCsrfHeaders } from "@/lib/client-csrf";
import SeverityBadge from "./TacticalReportCard/SeverityBadge";
import PriorityBadge from "./TacticalReportCard/PriorityBadge";
import ConfidenceBar from "./TacticalReportCard/ConfidenceBar";
import ClearanceTimeBar from "./TacticalReportCard/ClearanceTimeBar";
import ResourceChips from "./TacticalReportCard/ResourceChips";
import ESGMetricsPanel from "./TacticalReportCard/ESGMetricsPanel";

interface TacticalReportCardProps {
  report: DiagnosisReport;
  engineUsed?: "turbo" | "pro" | null;
}

function isValidUUID(str: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(str);
}

export default function TacticalReportCard({
  report,
  engineUsed,
}: TacticalReportCardProps) {
  const [visible, setVisible] = useState(false);
  const [dispatchOrder, setDispatchOrder] = useState<DispatchOrder | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showResolvedToast, setShowResolvedToast] = useState(false);
  const channelRef = useRef<ReturnType<typeof supabasePublic.channel> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const intervention = report.interventions[0];
  const canDispatch = isValidUUID(report.id);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 50);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!canDispatch) return;

    let cancelled = false;

    async function checkExistingOrder() {
      const { data, error } = await supabasePublic
        .from("dispatch_orders")
        .select("id, diagnostic_id, tactic_selected, status, created_at, updated_at")
        .eq("diagnostic_id", report.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (cancelled) return;
      if (error) {
        console.error("[Dispatch] 查询已有工单失败:", error);
        return;
      }
      if (data) {
        setDispatchOrder(data as DispatchOrder);
      }
    }

    checkExistingOrder();
    return () => {
      cancelled = true;
    };
  }, [canDispatch, report.id]);

  useEffect(() => {
    if (!dispatchOrder?.id) return;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const channel = (supabasePublic as any)
      .channel(`dispatch-order-${dispatchOrder.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "dispatch_orders",
          filter: `id=eq.${dispatchOrder.id}`,
        },
        (payload: { new: DispatchOrder }) => {
          const newRecord = payload.new;
          if (!newRecord) return;

          setDispatchOrder((prev) =>
            prev ? { ...prev, status: newRecord.status } : prev
          );

          if (newRecord.status === "RESOLVED") {
            setShowResolvedToast(true);
            if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
            toastTimerRef.current = setTimeout(() => {
              toastTimerRef.current = null;
              setShowResolvedToast(false);
            }, 5000);
          }
        }
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      if (channelRef.current) {
        supabasePublic.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [dispatchOrder?.id]);

  useEffect(() => {
    return () => {
      if (channelRef.current) {
        supabasePublic.removeChannel(channelRef.current);
        channelRef.current = null;
      }
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, []);

  const handleDispatch = async () => {
    if (!canDispatch || isSubmitting || dispatchOrder) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch("/api/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getCsrfHeaders() },
        body: JSON.stringify({
          diagnostic_id: report.id,
          tactic_selected: intervention?.tactic || "未指定战术",
        }),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.error || json.detail || `请求失败 (${res.status})`);
      }

      setDispatchOrder(json.order as DispatchOrder);
    } catch (err) {
      console.error("[Dispatch] 下发工单失败:", err);
      setSubmitError(
        err instanceof Error ? err.message : "工单下发失败：网络或服务器异常"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={`tactical-panel corner-accent relative transition-all duration-700 ${
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
      }`}
    >

      <div className="border-b border-tactical-border p-4">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Crosshair className="h-3.5 w-3.5 text-radar-green" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-radar-green">
                微循环诊断决议
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2 text-xs text-tactical-text">
              <MapPin className="h-3 w-3" />
              {report.location}
            </div>
          </div>
          <SeverityBadge severity={report.severity} />
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3">
          <ConfidenceBar value={report.confidence} />
          {intervention?.estimatedClearanceTime && (
            <ClearanceTimeBar timeStr={intervention.estimatedClearanceTime} />
          )}
        </div>
      </div>

      <div className="border-b border-tactical-border p-4">
        <div className="flex items-center gap-2 mb-3">
          <BarChart3 className="h-3.5 w-3.5 text-danger-red" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-danger-red">
            拥堵根因
          </span>
        </div>

        <div className="space-y-3">
          {report.rootCause.map((cause, idx) => (
            <div
              key={cause.id}
              className="relative pl-4 border-l border-danger-red/30"
              style={{
                transitionDelay: `${idx * 120}ms`,
              }}
            >
              <div className="absolute left-0 top-1 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-danger-red" />
              <div className="text-sm text-tactical-highlight leading-relaxed">
                {cause.description}
              </div>
              {cause.locationHint && (
                <div className="mt-1 flex items-center gap-1 text-[10px] text-tactical-text">
                  <MapPin className="h-2.5 w-2.5" />
                  {cause.locationHint}
                </div>
              )}
              {cause.bbox && (
                <div className="mt-1.5 flex items-center gap-1 text-[10px] font-mono text-danger-red/80">
                  <Crosshair className="h-2.5 w-2.5" />
                  BBOX [{cause.bbox.map((v) => v.toFixed(2)).join(", ")}]
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="border-b border-tactical-border p-4">
        <div className="flex items-center gap-2 mb-3">
          <Shield className="h-3.5 w-3.5 text-alert-yellow" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-alert-yellow">
            干预策略
          </span>
        </div>

        {intervention && (
          <div className="tactical-panel p-3 relative overflow-hidden">
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1.5">
                  <PriorityBadge priority={intervention.priority} />
                  {intervention.assignedUnit && (
                    <span className="text-[9px] text-tactical-text">
                      {intervention.assignedUnit}
                    </span>
                  )}
                </div>
                <div className="text-sm text-tactical-highlight leading-relaxed">
                  {intervention.tactic}
                </div>
              </div>
            </div>

            <div className="mt-2 flex items-center gap-1.5 text-[10px] text-radar-green">
              <Timer className="h-3 w-3" />
              {intervention.estimatedImpact}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-0 border-b border-tactical-border">

        {intervention?.secondaryRisk && (
          <div className="p-4 border-b lg:border-b-0 lg:border-r border-tactical-border">
            <div className="flex items-center gap-2 mb-2">
              <AlertOctagon className="h-3.5 w-3.5 text-danger-red" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-danger-red">
                次生风险推演
              </span>
            </div>
            <div className="rounded-sm border border-danger-red/20 bg-danger-red/5 px-3 py-2">
              <p className="text-xs text-tactical-highlight leading-relaxed">
                {intervention.secondaryRisk}
              </p>
            </div>
          </div>
        )}

        {intervention?.resourceAllocation && intervention.resourceAllocation.length > 0 && (
          <div className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <Package className="h-3.5 w-3.5 text-radar-green" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-radar-green">
                战术资源调配
              </span>
            </div>
            <ResourceChips items={intervention.resourceAllocation} />
          </div>
        )}
      </div>

      <details className="mt-6 group">
        <summary className="cursor-pointer list-none flex items-center gap-2 text-[10px] text-tactical-text/40 uppercase tracking-wider hover:text-tactical-text/70 transition-colors select-none">
          <span className="text-xs">📊</span>
          <span>综合效益推演（后台数据）</span>
          <span className="text-[9px] text-tactical-text/20 ml-auto group-open:hidden">点击展开</span>
          <span className="text-[9px] text-tactical-text/20 ml-auto hidden group-open:inline">点击收起</span>
        </summary>
        <div className="mt-2">
          <ESGMetricsPanel report={report} />
        </div>
      </details>

      <div className="mt-6 pt-5 border-t border-white/10 p-4">

        {showResolvedToast && (
          <div className="mb-3 flex items-center gap-2 rounded-sm border border-radar-green/40 bg-radar-green/10 px-3 py-2 text-xs text-radar-green animate-pulse">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            路口拥堵已解除，干预闭环完成
          </div>
        )}

        {submitError && (
          <div className="mb-3 flex items-center gap-2 rounded-sm border border-danger-red/30 bg-danger-red/10 px-3 py-2 text-xs text-danger-red">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {submitError}
          </div>
        )}

        {!canDispatch && (
          <div className="mb-3 text-[10px] text-tactical-text/40 font-mono">
            诊断记录未持久化至数据库，工单调度不可用
          </div>
        )}

        {!dispatchOrder ? (
          <button
            onClick={handleDispatch}
            disabled={isSubmitting || !canDispatch}
            className="w-full relative overflow-hidden group py-3.5 border border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/10 transition-all rounded-md flex items-center justify-center gap-3 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <div className="absolute inset-0 w-full h-full bg-[linear-gradient(90deg,transparent,rgba(16,185,129,0.1),transparent)] -translate-x-full group-hover:animate-[shimmer_1.5s_infinite]" />
            {isSubmitting ? (
              <Loader2 className="w-5 h-5 text-emerald-400 animate-spin" />
            ) : (
              <Send className="w-5 h-5 text-emerald-400 group-hover:translate-x-1 transition-transform" />
            )}
            <span className="font-mono text-sm tracking-[0.2em] text-emerald-400 font-bold">
              {isSubmitting ? "指令序列加密生成中..." : "一键下发干预工单"}
            </span>
          </button>
        ) : (
          <div className="bg-black/40 border border-slate-700/50 rounded-md p-5">
            <div className="flex justify-between items-center mb-6">
              <span className="text-xs font-mono text-slate-400">ORDER_ID: {dispatchOrder.id.split("-")[0]}</span>
              <div className="flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${dispatchOrder.status === "RESOLVED" ? "bg-slate-500" : "bg-emerald-400"}`} />
                  <span className={`relative inline-flex rounded-full h-2 w-2 ${dispatchOrder.status === "RESOLVED" ? "bg-slate-500" : "bg-emerald-500"}`} />
                </span>
                <span className="text-xs text-emerald-400 font-mono tracking-widest">REALTIME SYNC</span>
              </div>
            </div>

            <div className="relative flex justify-between items-center px-4">
              <div className="absolute left-4 right-4 top-1/2 h-[1px] bg-slate-800 -z-10 -translate-y-1/2" />

              <div className="flex flex-col items-center gap-2">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-mono border bg-slate-900 ${["DISPATCHED", "EN_ROUTE", "RESOLVED"].includes(dispatchOrder.status) ? "border-emerald-400 text-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.3)]" : "border-slate-700 text-slate-600"}`}>1</div>
                <span className="text-[10px] text-slate-400">指挥下发</span>
              </div>

              <div className="flex flex-col items-center gap-2">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-mono border bg-slate-900 ${["EN_ROUTE", "RESOLVED"].includes(dispatchOrder.status) ? "border-emerald-400 text-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.3)]" : "border-slate-700 text-slate-600"}`}>2</div>
                <span className="text-[10px] text-slate-400">终端接单</span>
              </div>

              <div className="flex flex-col items-center gap-2">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-mono border bg-slate-900 ${dispatchOrder.status === "RESOLVED" ? "border-emerald-400 text-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.6)]" : "border-slate-700 text-slate-600"}`}>3</div>
                <span className="text-[10px] text-slate-400">处置闭环</span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="px-4 py-2 flex items-center justify-between border-t border-tactical-border/60">
        <span className="text-[9px] text-tactical-text/50 font-mono">
          ID: {report.id}
        </span>
        <div className="flex items-center gap-2">
          {engineUsed && (
            <span
              className={`inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[9px] font-bold font-mono uppercase tracking-wider ${
                engineUsed === "turbo"
                  ? "border-radar-green/30 bg-radar-green/10 text-radar-green"
                  : "border-alert-yellow/30 bg-alert-yellow/10 text-alert-yellow"
              }`}
            >
              {engineUsed === "turbo" ? "V-TURBO" : "V-PRO"}
            </span>
          )}
          <div className="flex items-center gap-1 text-[9px] text-radar-green/70">
            <CheckCircle2 className="h-3 w-3" />
            决议已生成
          </div>
        </div>
      </div>
    </div>
  );
}
