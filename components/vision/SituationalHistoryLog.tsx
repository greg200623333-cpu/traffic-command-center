"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Clock, X, History, MapPin, AlertCircle, Trash2 } from "lucide-react";
import { supabasePublic } from "@/lib/supabaseClient";

interface HistoryRecord {
  id: string;
  image_url: string | null;
  location: string;
  root_cause: string;
  severity: "LOW" | "MEDIUM" | "HIGH";
  created_at: string;
  dispatch_orders?: { status: string }[] | null;
}

interface SituationalHistoryLogProps {
  limit?: number;
  onClose?: () => void;
  operatorName?: string | null;
}

const SEVERITY_BADGE: Record<string, { label: string; cls: string }> = {
  HIGH: {
    label: "高危",
    cls: "bg-danger-red/10 text-danger-red border-danger-red/30",
  },
  MEDIUM: {
    label: "中度",
    cls: "bg-alert-yellow/10 text-alert-yellow border-alert-yellow/30",
  },
  LOW: {
    label: "轻度",
    cls: "bg-radar-green/10 text-radar-green border-radar-green/30",
  },
};

function statusDotCls(status?: string) {
  switch (status) {
    case "RESOLVED":
      return "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]";
    case "EN_ROUTE":
      return "bg-alert-yellow shadow-[0_0_6px_rgba(255,204,0,0.6)]";
    case "DISPATCHED":
      return "bg-blue-400 shadow-[0_0_6px_rgba(96,165,250,0.6)]";
    default:
      return "bg-slate-600";
  }
}

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString("zh-CN", { hour12: false });
  } catch {
    return "--:--:--";
  }
}

function TimelineItem({
  item,
  onDelete,
}: {
  item: HistoryRecord;
  onDelete?: (id: string) => void;
}) {
  const severity = SEVERITY_BADGE[item.severity] ?? SEVERITY_BADGE.LOW;
  const dispatchStatus = item.dispatch_orders?.[0]?.status;

  return (
    <div className="relative pl-5 pb-5 last:pb-0 group/item">

      <div className="absolute left-[5px] top-2 bottom-0 w-px bg-slate-700/40" />

      <div
        className={`absolute left-[3px] top-2 h-[5px] w-[5px] rounded-full ${statusDotCls(
          dispatchStatus
        )}`}
      />

      <div className="flex items-center gap-1.5 mb-1">
        <span className="text-[10px] font-mono text-slate-500">
          {formatTime(item.created_at)}
        </span>
        {onDelete && (
          <button
            onClick={() => {
              if (
                window.confirm(
                  "确认删除该条诊断记录？关联图片与工单将一并清理。"
                )
              ) {
                onDelete(item.id);
              }
            }}
            className="ml-auto opacity-100 md:opacity-0 md:group-hover/item:opacity-100 text-slate-600 hover:text-danger-red transition-all"
            title="删除记录"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        )}
      </div>

      <div className="bg-slate-900/50 backdrop-blur-md border border-white/5 rounded-sm p-2.5 flex gap-3 transition-all hover:border-white/10">

        {item.image_url ? (
          <img
            src={item.image_url}
            alt="诊断图"
            className="w-12 h-12 object-cover rounded-sm grayscale-[50%] shrink-0 border border-white/5"
          />
        ) : (
          <div className="w-12 h-12 rounded-sm bg-slate-800/60 border border-white/5 flex items-center justify-center shrink-0">
            <MapPin className="h-4 w-4 text-slate-600" />
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 mb-1">
            <span className="text-[11px] font-medium text-slate-200 truncate">
              {item.location}
            </span>
            <span
              className={`shrink-0 rounded-sm border px-1 py-px text-[9px] font-bold uppercase tracking-wider ${severity.cls}`}
            >
              {severity.label}
            </span>
          </div>
          <div className="text-[10px] text-slate-400 truncate leading-relaxed">
            {item.root_cause}
          </div>
          {dispatchStatus && (
            <div className="mt-1 text-[9px] font-mono text-slate-500">
              工单: {dispatchStatus}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function SituationalHistoryLog({
  limit = 10,
  onClose,
  operatorName: operatorNameProp,
}: SituationalHistoryLogProps) {
  const [list, setList] = useState<HistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scope, setScope] = useState<"mine" | "all">("all");
  const [operatorName, setOperatorName] = useState<string | null>(
    operatorNameProp ?? null
  );
  const cancelledRef = useRef(false);

  useEffect(() => {
    if (operatorNameProp !== undefined) {
      setOperatorName(operatorNameProp);
      return;
    }
    // HttpOnly cookie cannot be read via document.cookie
    fetch("/api/auth/session", { method: "GET" })
      .then((res) => res.ok ? res.json() : null)
      .then((data) => {
        if (data?.operatorName) setOperatorName(data.operatorName);
      })
      .catch(() => {});
  }, [operatorNameProp]);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    setError(null);

    let query = supabasePublic
      .from("traffic_diagnostics")
      .select(
        "id, image_url, location, root_cause, severity, created_at, operator_name"
      )
      .order("created_at", { ascending: false })
      .limit(limit);

    if (scope === "mine" && operatorName) {
      query = query.eq("operator_name", operatorName);
    }

    const { data: diagnostics, error: diagErr } = await query;

    if (cancelledRef.current) return;
    if (diagErr) {
      console.error("[History] 诊断记录查询失败:", diagErr);
      setError("作战档案读取失败");
      setList([]);
      setLoading(false);
      return;
    }

    const rows = diagnostics ?? [];
    const diagnosticIds = rows.map((r: { id: string }) => r.id);

    let orderMap = new Map<string, string>();
    if (diagnosticIds.length > 0) {
      const { data: orders, error: orderErr } = await supabasePublic
        .from("dispatch_orders")
        .select("diagnostic_id, status")
        .in("diagnostic_id", diagnosticIds);

      if (orderErr) {
        console.error("[History] 工单查询失败:", orderErr);
      } else {
        orders?.forEach((o: { diagnostic_id: string; status: string }) => {
          if (!orderMap.has(o.diagnostic_id)) {
            orderMap.set(o.diagnostic_id, o.status);
          }
        });
      }
    }

    const merged: HistoryRecord[] = rows.map((r: { id: string; image_url: string | null; location: string; root_cause: string; severity: string; created_at: string }) => ({
      id: r.id,
      image_url: r.image_url,
      location: r.location,
      root_cause: r.root_cause,
      severity: (["LOW", "MEDIUM", "HIGH"].includes(r.severity) ? r.severity : "LOW") as HistoryRecord["severity"],
      created_at: r.created_at,
      dispatch_orders: orderMap.has(r.id)
        ? [{ status: orderMap.get(r.id)! }]
        : [],
    }));

    setList(merged);
    setLoading(false);
  }, [limit, scope, operatorName]);

  useEffect(() => {
    cancelledRef.current = false;
    fetchHistory();

    const channel = supabasePublic
      .channel("traffic_diagnostics_changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "traffic_diagnostics",
        },
        () => {
          if (!cancelledRef.current) {
            fetchHistory();
          }
        }
      )
      .subscribe();

    return () => {
      cancelledRef.current = true;
      supabasePublic.removeChannel(channel);
    };
  }, [fetchHistory]);

  const handleDelete = useCallback(
    async (id: string) => {
      try {
        const res = await fetch(`/api/diagnostics/${id}`, {
          method: "DELETE",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || "删除失败");
        }
        await fetchHistory();
      } catch (err) {
        console.error("[History] 删除失败:", err);
        alert(err instanceof Error ? err.message : "删除失败");
      }
    },
    [fetchHistory]
  );

  return (
    <div className="flex flex-col h-full bg-[#0D1117]/95 backdrop-blur-xl border-l border-white/5">

      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <History className="h-3.5 w-3.5 text-radar-green" />
          <span className="text-xs font-bold uppercase tracking-widest text-slate-200">
            全域态势回溯案卷
          </span>
          <span className="text-[9px] font-mono text-slate-500 tracking-wider">
            GLOBAL EVENT LOG
          </span>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="flex h-6 w-6 items-center justify-center rounded-sm border border-white/10 text-slate-400 hover:text-slate-200 hover:border-white/20 transition-colors"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      {operatorName && (
        <div className="px-4 py-2 border-b border-white/5 flex gap-2">
          <button
            onClick={() => setScope("mine")}
            className={`flex-1 rounded-sm px-2 py-1 text-[10px] font-bold uppercase tracking-wider transition-all ${
              scope === "mine"
                ? "bg-radar-green/10 text-radar-green border border-radar-green/30"
                : "bg-transparent text-slate-500 border border-transparent hover:text-slate-300"
            }`}
          >
            我的案卷
          </button>
          <button
            onClick={() => setScope("all")}
            className={`flex-1 rounded-sm px-2 py-1 text-[10px] font-bold uppercase tracking-wider transition-all ${
              scope === "all"
                ? "bg-radar-green/10 text-radar-green border border-radar-green/30"
                : "bg-transparent text-slate-500 border border-transparent hover:text-slate-300"
            }`}
          >
            全域案卷
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto scrollbar-tactical px-4 py-3">
        {loading && (
          <div className="flex items-center justify-center py-8 gap-2 text-[10px] text-slate-500 font-mono">
            <Clock className="h-3 w-3 animate-pulse" />
            正在调取作战档案...
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-sm border border-danger-red/30 bg-danger-red/10 px-3 py-2 text-xs text-danger-red">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            {error}
          </div>
        )}

        {!loading && list.length === 0 && (
          <div className="text-center py-8 text-[10px] text-slate-500 font-mono">
            暂无历史案卷记录
          </div>
        )}

        {!loading &&
          list.map((item) => (
            <TimelineItem
              key={item.id}
              item={item}
              onDelete={handleDelete}
            />
          ))}
      </div>

      <div className="px-4 py-2 border-t border-white/5 text-[9px] font-mono text-slate-600 flex justify-between">
        <span>TOTAL RECORDS: {list.length}</span>
        <span>LIMIT: {limit}</span>
      </div>
    </div>
  );
}
