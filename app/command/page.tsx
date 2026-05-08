"use client";

import { useCallback, useEffect, useState, useRef, Suspense, useReducer } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  Terminal, Clock, Radio, Server, LogIn, History,
  Crosshair, Route, ShieldAlert, Scan, Image as ImageIcon, MapPin,
} from "lucide-react";
import { parse as parseExif } from "exifr";
import { supabasePublic } from "@/lib/supabaseClient";
import TacticalReportCard from "@/components/vision/TacticalReportCard";
import { useTrafficFlowRealtime, FlowUpdate } from "@/lib/realtime-sync";
import type { FlowPoint } from "@/components/dashboard/TrafficMap";
import type { DiagnosisReport, ExifMeta } from "@/lib/types";
import { TONGZHOU_INTERSECTIONS } from "@/lib/topology";
import { calcCongestionIndex } from "@/lib/estimators";
import { getCsrfHeaders } from "@/lib/client-csrf";
import FlowForecastCard from "@/components/dashboard/FlowForecastCard";
import MultiSourcePanel from "@/components/dashboard/MultiSourcePanel";
import SignalCompatPanel from "@/components/dashboard/SignalCompatPanel";
import SignalControlLevels from "@/components/dashboard/SignalControlLevels";

const TrafficMap = dynamic(
  () => import("@/components/dashboard/TrafficMap").then((mod) => mod.default),
  { ssr: false }
);

const SituationalHistoryLog = dynamic(
  () => import("@/components/vision/SituationalHistoryLog"),
  { ssr: false, loading: () => <div className="h-full w-full bg-black/60 animate-pulse" /> }
);


type SignalPlan = { cycle_seconds: number; phases: { phase_id: string; name: string; green_seconds: number }[] };
type GreenWaveResult = { common_cycle?: number; bandwidth_pct?: number; solver_status?: string; error?: string; needLogin?: boolean };
type PriorityResult = { summary?: { totalTimeSavedSeconds?: number; totalSections?: number }; error?: string; needLogin?: boolean };

interface CommandState {
  isLoggedIn: boolean;
  operatorName: string | null;
  flowPoints: FlowPoint[];
  selectedPointId: string | null;
  selectedPoint: FlowPoint | null;
  selectedReport: DiagnosisReport | null;
  diagnosing: boolean;
  signalPlan: SignalPlan | null;
  activeRightTab: "tactical" | "vision";
  showHistory: boolean;
  historyCount: number;
  gwLoading: boolean;
  priLoading: boolean;
  greenWaveResult: GreenWaveResult | null;
  priorityResult: PriorityResult | null;
}

type CommandAction =
  | { type: "SET_SESSION"; isLoggedIn: boolean; operatorName: string | null }
  | { type: "SET_FLOW_POINTS"; flowPoints: FlowPoint[] }
  | { type: "SELECT_POINT"; point: FlowPoint }
  | { type: "SET_DIAGNOSING"; diagnosing: boolean }
  | { type: "SET_DIAGNOSIS_RESULT"; report: DiagnosisReport; signalPlan: SignalPlan | null }
  | { type: "SET_TAB"; tab: "tactical" | "vision" }
  | { type: "TOGGLE_HISTORY" }
  | { type: "SET_HISTORY_COUNT"; count: number }
  | { type: "SET_GW_LOADING"; loading: boolean }
  | { type: "SET_GW_RESULT"; result: GreenWaveResult | null }
  | { type: "SET_PRI_LOADING"; loading: boolean }
  | { type: "SET_PRI_RESULT"; result: PriorityResult | null }
  | { type: "SET_SIGNAL_PLAN"; plan: SignalPlan }
  | { type: "CLEAR_SELECTION" };

function commandReducer(state: CommandState, action: CommandAction): CommandState {
  switch (action.type) {
    case "SET_SESSION":
      return { ...state, isLoggedIn: action.isLoggedIn, operatorName: action.operatorName };
    case "SET_FLOW_POINTS":
      return { ...state, flowPoints: action.flowPoints };
    case "SELECT_POINT":
      return {
        ...state,
        selectedPointId: action.point.id,
        selectedPoint: action.point,
        selectedReport: null,
        signalPlan: null,
        greenWaveResult: null,
        priorityResult: null,
      };
    case "SET_DIAGNOSING":
      return { ...state, diagnosing: action.diagnosing };
    case "SET_DIAGNOSIS_RESULT":
      return { ...state, selectedReport: action.report, signalPlan: action.signalPlan };
    case "SET_SIGNAL_PLAN":
      return { ...state, signalPlan: action.plan };
    case "SET_TAB":
      return { ...state, activeRightTab: action.tab };
    case "TOGGLE_HISTORY":
      return { ...state, showHistory: !state.showHistory };
    case "SET_HISTORY_COUNT":
      return { ...state, historyCount: action.count };
    case "SET_GW_LOADING":
      return { ...state, gwLoading: action.loading, greenWaveResult: action.loading ? null : state.greenWaveResult };
    case "SET_GW_RESULT":
      return { ...state, gwLoading: false, greenWaveResult: action.result };
    case "SET_PRI_LOADING":
      return { ...state, priLoading: action.loading, priorityResult: action.loading ? null : state.priorityResult };
    case "SET_PRI_RESULT":
      return { ...state, priLoading: false, priorityResult: action.result };
    case "CLEAR_SELECTION":
      return { ...state, selectedPointId: null, selectedPoint: null, selectedReport: null, signalPlan: null };
    default:
      return state;
  }
}

const initialState: CommandState = {
  isLoggedIn: false,
  operatorName: null,
  flowPoints: [],
  selectedPointId: null,
  selectedPoint: null,
  selectedReport: null,
  diagnosing: false,
  signalPlan: null,
  activeRightTab: "tactical",
  showHistory: false,
  historyCount: 0,
  gwLoading: false,
  priLoading: false,
  greenWaveResult: null,
  priorityResult: null,
};


function SystemClock() {
  const [time, setTime] = useState<Date | null>(null);
  useEffect(() => { setTime(new Date()); const t = setInterval(() => setTime(new Date()), 1000); return () => clearInterval(t); }, []);
  const f = (n: number) => n.toString().padStart(2, "0");
  return (
    <div className="flex items-center gap-1.5 text-[10px] text-tactical-text/50 font-mono">
      <Clock className="h-3 w-3" />
      {time ? `${f(time.getHours())}:${f(time.getMinutes())}:${f(time.getSeconds())}` : "--:--:--"}
    </div>
  );
}

function StatusBar() {
  return (
    <div className="flex items-center gap-3 text-[10px]">
      <span className="inline-flex h-2 w-2"><span className="absolute inline-flex h-2 w-2 animate-ping rounded-full bg-radar-green opacity-75" /><span className="relative inline-flex h-2 w-2 rounded-full bg-radar-green shadow-[0_0_6px_#00ff88aa]" /></span>
      <span className="font-bold uppercase tracking-widest text-radar-green">在线</span>
      <span className="text-tactical-text/40"><Radio className="h-3 w-3 inline" /> 3/3</span>
    </div>
  );
}

function OperatorBadge({ name: propName }: { name?: string | null }) {
  const [name, setName] = useState<string | null>(propName ?? null);
  useEffect(() => {
    if (propName !== undefined) { setName(propName); return; }
    fetch("/api/auth/session").then(r => r.ok ? r.json() : null).then(d => { if (d?.operatorName) setName(d.operatorName); }).catch((e: unknown) => { console.error("[OperatorBadge] Session fetch failed:", e instanceof Error ? e.message : e); });
  }, [propName]);
  if (!name) return null;
  return <span className="text-[10px] text-radar-green/70 font-mono truncate max-w-[100px]">{name}</span>;
}


export default function GlobalCommandDashboard() {
  const router = useRouter();
  const [state, dispatch] = useReducer(commandReducer, initialState);
  const {
    isLoggedIn, operatorName, flowPoints, selectedPointId, selectedPoint,
    selectedReport, diagnosing, signalPlan, activeRightTab, showHistory,
    historyCount, gwLoading, priLoading, greenWaveResult, priorityResult,
  } = state;
  const [visionFile, setVisionFile] = useState<File | null>(null);
  const [visionPreviewUrl, setVisionPreviewUrl] = useState<string | null>(null);
  const [visionPrompt, setVisionPrompt] = useState("");
  const [visionError, setVisionError] = useState<string | null>(null);
  const [visionReport, setVisionReport] = useState<Record<string, unknown> | null>(null);
  const [visionExif, setVisionExif] = useState<ExifMeta | null>(null);
  const [visionLoading, setVisionLoading] = useState(false);
  const visionFileInputRef = useRef<HTMLInputElement>(null);
  const flowPointsRef = useRef(flowPoints);
  flowPointsRef.current = flowPoints;

  // Cleanup blob URL on unmount
  const visionPreviewRef = useRef<string | null>(null);
  useEffect(() => {
    visionPreviewRef.current = visionPreviewUrl;
    return () => { if (visionPreviewRef.current) URL.revokeObjectURL(visionPreviewRef.current); };
  }, [visionPreviewUrl]);


  // Session check
  useEffect(() => {
    fetch("/api/auth/session")
      .then(r => r.ok ? r.json() : null)
      .then(d => { dispatch({ type: "SET_SESSION", isLoggedIn: d?.authenticated ?? false, operatorName: d?.operatorName ?? null }); })
      .catch((e) => { console.error("[Command] Session check failed:", e instanceof Error ? e.message : e); dispatch({ type: "SET_SESSION", isLoggedIn: false, operatorName: null }); });
  }, []);

  // History count
  useEffect(() => {
    supabasePublic.from("traffic_diagnostics").select("*", { count: "exact", head: true }).then(({ count }) => dispatch({ type: "SET_HISTORY_COUNT", count: count ?? 0 }));
    const ch = supabasePublic.channel("diag_count").on("postgres_changes", { event: "*", schema: "public", table: "traffic_diagnostics" }, () => {
      supabasePublic.from("traffic_diagnostics").select("*", { count: "exact", head: true }).then(({ count }) => dispatch({ type: "SET_HISTORY_COUNT", count: count ?? 0 }));
    }).subscribe();
    return () => { supabasePublic.removeChannel(ch); };
  }, []);

  // Load flow data from topology + Supabase
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const coordMap: Record<string, { lat: number; lng: number }> = {};
        for (const ix of TONGZHOU_INTERSECTIONS) coordMap[ix.name] = { lat: ix.latitude, lng: ix.longitude };
        const names = Object.keys(coordMap);
        const { data } = await supabasePublic.from("traffic_flow_data")
          .select("id, location, flow_rate, speed_kmh, occupancy_pct")
          .in("location", names)
          .order("recorded_at", { ascending: false })
          .limit(names.length * 3);
        if (cancelled || !data) return;
        const seen = new Set<string>();
        const pointsMap = new Map<string, typeof data[0]>();
        for (const row of data) {
          if (!seen.has(row.location)) { seen.add(row.location); pointsMap.set(row.location, row); }
        }
        const pts: FlowPoint[] = [];
        for (const name of names) {
          const row = pointsMap.get(name);
          const c = coordMap[name];
          if (!c) continue;
          const speed = row ? Number(row.speed_kmh) : 0;
          const occ = row ? Number(row.occupancy_pct) : 0;
          pts.push({ id: row?.id || name, name, lng: c.lng, lat: c.lat, speedKmh: speed, occupancyPct: occ, flowRate: Math.max(0, Number(row?.flow_rate) || 0), congestionIndex: calcCongestionIndex(speed, occ) });
        }
        if (!cancelled) dispatch({ type: "SET_FLOW_POINTS", flowPoints: pts });
      } catch (e) { console.error("[Command] Flow data load failed:", e instanceof Error ? e.message : e); }
    })();
    return () => { cancelled = true; };
  }, []);

  // Realtime
  useTrafficFlowRealtime((update: FlowUpdate) => {
    flowPointsRef.current = flowPointsRef.current.map(p => p.name === update.location ? { ...p, speedKmh: Number(update.speed_kmh), occupancyPct: Number(update.occupancy_pct), flowRate: update.flow_rate, congestionIndex: calcCongestionIndex(Number(update.speed_kmh), Number(update.occupancy_pct)) } : p);
    dispatch({ type: "SET_FLOW_POINTS", flowPoints: flowPointsRef.current });
  });


  const handlePointClick = useCallback((point: FlowPoint) => {
    dispatch({ type: "SELECT_POINT", point });
    dispatch({ type: "SET_DIAGNOSING", diagnosing: true });
    (async () => {
      try {
        const res = await fetch("/api/v1/diagnose", { method: "POST", headers: { "Content-Type": "application/json", ...getCsrfHeaders() }, body: JSON.stringify({ location: point.name, engine: "pro" }) });
        if (res.ok) {
          const json = await res.json();
          if (json.data?.report) dispatch({ type: "SET_DIAGNOSIS_RESULT", report: json.data.report, signalPlan: null });
        } else { console.warn("[Command] Diagnose API returned", res.status); }
      } catch (e) { console.error("[Command] Diagnose failed:", e instanceof Error ? e.message : e); } finally { dispatch({ type: "SET_DIAGNOSING", diagnosing: false }); }
      try {
        const r2 = await fetch("/api/v1/signal-timing", { method: "POST", headers: { "Content-Type": "application/json", ...getCsrfHeaders() }, body: JSON.stringify({ intersection_id: point.name, phases: [{ phase_id: "A", name: "东西直行", critical_flow: point.flowRate, saturation_flow: 1800, min_green: 20, max_green: 60 }, { phase_id: "B", name: "东西左转", critical_flow: Math.round(point.flowRate * 0.5), saturation_flow: 1800, min_green: 15, max_green: 40 }, { phase_id: "C", name: "南北直行", critical_flow: Math.round(point.flowRate * 0.8), saturation_flow: 1800, min_green: 20, max_green: 60 }, { phase_id: "D", name: "南北左转", critical_flow: Math.round(point.flowRate * 0.4), saturation_flow: 1800, min_green: 15, max_green: 40 }], severity: "MEDIUM" }) });
        if (r2.ok) { const j = await r2.json(); dispatch({ type: "SET_SIGNAL_PLAN", plan: j.data }); }
      } catch (e) { console.error("[Command] Signal timing failed:", e instanceof Error ? e.message : e); }
    })();
  }, []);

  const handleLogin = useCallback(() => { router.push(isLoggedIn ? "/console" : "/login"); }, [router, isLoggedIn]);

  const runGreenWave = useCallback(async () => {
    if (flowPoints.length < 2) return;
    dispatch({ type: "SET_GW_LOADING", loading: true });
    try {
      const res = await fetch("/api/v1/green-wave/optimize", { method: "POST", headers: { "Content-Type": "application/json", ...getCsrfHeaders() }, body: JSON.stringify({ corridor_name: "通州核心区干线", intersections: flowPoints.slice(0, 4).map(p => ({ id: p.id, name: p.name, lat: p.lat, lng: p.lng })), target_speed_kmh: 45, direction: "bidirectional" }) });
      if (res.ok) dispatch({ type: "SET_GW_RESULT", result: (await res.json()).data });
      else { console.warn("[Command] GreenWave returned", res.status); dispatch({ type: "SET_GW_RESULT", result: { error: res.status === 401 ? "请先登录" : "优化失败" } }); }
    } catch (e) { console.error("[Command] GreenWave failed:", e instanceof Error ? e.message : e); dispatch({ type: "SET_GW_RESULT", result: { error: "网络异常" } }); }
  }, [flowPoints]);

  const runPriorityPassage = useCallback(async () => {
    if (!selectedPoint) return;
    dispatch({ type: "SET_PRI_LOADING", loading: true });
    try {
      const res = await fetch("/api/v1/priority-passage", { method: "POST", headers: { "Content-Type": "application/json", ...getCsrfHeaders() }, body: JSON.stringify({ vehicleType: "ambulance", startIntersection: selectedPoint.name, endIntersection: TONGZHOU_INTERSECTIONS[TONGZHOU_INTERSECTIONS.length - 1]?.name || selectedPoint.name, urgency: "critical" }) });
      if (res.ok) dispatch({ type: "SET_PRI_RESULT", result: (await res.json()).data });
      else { console.warn("[Command] Priority returned", res.status); dispatch({ type: "SET_PRI_RESULT", result: { error: res.status === 401 ? "请先登录" : "创建失败" } }); }
    } catch (e) { console.error("[Command] Priority failed:", e instanceof Error ? e.message : e); dispatch({ type: "SET_PRI_RESULT", result: { error: "网络异常" } }); }
  }, [selectedPoint]);

  // Vision handlers
  const handleVisionFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setVisionError("仅支持 JPG/PNG/WEBP"); return; }
    if (file.size > 10 * 1024 * 1024) { setVisionError("最大 10MB"); return; }
    setVisionError(null); setVisionFile(file); setVisionReport(null);
    const prevUrl = visionPreviewUrl; setVisionPreviewUrl(URL.createObjectURL(file)); if (prevUrl) URL.revokeObjectURL(prevUrl);
    try { const exif = await parseExif(file); if (exif) setVisionExif({ dateTimeOriginal: exif.DateTimeOriginal, latitude: exif.latitude, longitude: exif.longitude }); else setVisionExif(null); } catch { setVisionExif(null); }
  }, []);

  const submitVision = useCallback(async () => {
    if (!visionFile) return;
    setVisionLoading(true); setVisionError(null);
    try {
      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve, reject) => { reader.onload = () => resolve(reader.result as string); reader.onerror = reject; reader.readAsDataURL(visionFile); });
      const body: any = { imageBase64: base64, engine: "pro", prompt: visionPrompt };
      if (visionExif) body.exifMeta = visionExif;
      const res = await fetch("/api/v1/diagnose", { method: "POST", headers: { "Content-Type": "application/json", ...getCsrfHeaders() }, body: JSON.stringify(body) });
      if (res.ok) { const json = await res.json(); setVisionReport(json.data?.report); }
      else setVisionError("诊断请求失败");
    } catch (e) { console.error("[Command] Vision submit failed:", e instanceof Error ? e.message : e); setVisionError("网络异常"); }
    finally { setVisionLoading(false); }
  }, [visionFile, visionPrompt, visionExif]);


  return (
    <div className="relative h-screen w-screen overflow-hidden bg-black">
      {/* 全屏地图 */}
      <section className="absolute inset-0 z-0">
        <TrafficMap flowPoints={flowPoints} onPointClick={handlePointClick} selectedPointId={selectedPointId} height="100%" />
      </section>

      {/* 玻璃态顶栏 h-12 */}
      <header className="absolute top-0 left-0 right-0 z-30 h-12 flex items-center justify-between px-4 backdrop-blur-md bg-black/60 border-b border-white/5">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2"><Terminal className="h-4 w-4 text-radar-green" /><span className="text-xs font-bold tracking-wider text-tactical-highlight">数脉交管</span></Link>
          <span className="text-[9px] text-tactical-text/30 hidden sm:inline">全局态势推演</span>
        </div>
        <div className="flex items-center gap-3">
          <StatusBar />
          <span className="text-[10px] text-tactical-text/30 hidden lg:inline font-mono">{historyCount} 案卷</span>
          <SystemClock />
          <OperatorBadge name={operatorName} />
          <button onClick={() => dispatch({ type: "TOGGLE_HISTORY" })} className="relative text-tactical-text/50 hover:text-tactical-text" title="案卷" aria-label="查看历史诊断记录"><History className="h-3.5 w-3.5" />{!showHistory && historyCount > 0 && <span className="absolute -top-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-danger-red animate-pulse" />}</button>
          {isLoggedIn ? <Link href="/console" className="text-radar-green/60 hover:text-radar-green" title="控制台"><Server className="h-3.5 w-3.5" /></Link> : <button onClick={handleLogin} className="text-alert-yellow/60 hover:text-alert-yellow" title="登录"><LogIn className="h-3.5 w-3.5" /></button>}
        </div>
      </header>

      {/* 右侧浮动玻璃面板 */}
      <aside className="absolute top-12 right-0 bottom-0 z-20 w-[380px] border-l border-white/5 backdrop-blur-lg bg-black/40 overflow-y-auto">
        <div className="sticky top-0 z-10 p-3 pb-0 backdrop-blur-md bg-black/60">
          <div className="flex rounded-lg border border-white/5 bg-white/[0.02] p-0.5">
            <button onClick={() => dispatch({ type: "SET_TAB", tab: "tactical" })} aria-selected={activeRightTab === "tactical"} aria-pressed={activeRightTab === "tactical"} className={`flex-1 rounded-md px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest transition-all ${activeRightTab === "tactical" ? "bg-radar-green/10 text-radar-green border border-radar-green/20" : "text-tactical-text/40 hover:text-tactical-text/70"}`}><Crosshair className="h-3 w-3 inline mr-1" />战术操作</button>
            <button onClick={() => dispatch({ type: "SET_TAB", tab: "vision" })} aria-selected={activeRightTab === "vision"} aria-pressed={activeRightTab === "vision"} className={`flex-1 rounded-md px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest transition-all ${activeRightTab === "vision" ? "bg-radar-green/10 text-radar-green border border-radar-green/20" : "text-tactical-text/40 hover:text-tactical-text/70"}`}><Scan className="h-3 w-3 inline mr-1" />视觉情报</button>
          </div>
        </div>

        <div className="p-3 pt-1 space-y-3">
          <Suspense fallback={<div className="animate-pulse space-y-3"><div className="h-20 rounded-xl bg-white/5" /><div className="h-32 rounded-xl bg-white/5" /><div className="h-16 rounded-xl bg-white/5" /></div>}>
          {activeRightTab === "tactical" && (
            !selectedPoint ? (
              <div className="rounded-xl border border-white/5 bg-white/[0.03] backdrop-blur-md p-8 text-center hover:bg-white/[0.05] transition-all">
                <Crosshair className="h-8 w-8 text-tactical-text/30 mx-auto mb-3" />
                <p className="text-xs text-tactical-text/50 font-mono">点击地图上的路口标记<br />触发 AI 态势诊断</p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl border border-white/5 bg-white/[0.03] backdrop-blur-md p-4 hover:bg-white/[0.05] hover:border-white/10 transition-all">
                  <h3 className="text-xs font-bold tracking-wider text-tactical-highlight mb-3">{selectedPoint.name}</h3>
                  <div className="grid grid-cols-3 gap-3">
                    <div><div className="text-[10px] text-tactical-text/50">车速</div><div className="text-lg font-bold font-mono text-radar-green">{selectedPoint.speedKmh}<span className="text-[10px]"> km/h</span></div></div>
                    <div><div className="text-[10px] text-tactical-text/50">占有率</div><div className="text-lg font-bold font-mono text-alert-yellow">{selectedPoint.occupancyPct}<span className="text-[10px]">%</span></div></div>
                    <div><div className="text-[10px] text-tactical-text/50">拥堵指数</div><div className={`text-lg font-bold font-mono ${selectedPoint.congestionIndex >= 70 ? "text-danger-red" : selectedPoint.congestionIndex >= 40 ? "text-alert-yellow" : "text-radar-green"}`}>{selectedPoint.congestionIndex}</div></div>
                  </div>
                </div>
                {diagnosing && <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4 text-center"><div className="animate-pulse text-radar-green text-sm font-mono">AI 正在推演态势...</div></div>}
                {selectedReport && <TacticalReportCard report={selectedReport} />}
                {signalPlan && (
                  <div className="rounded-xl border border-radar-green/20 bg-radar-green/[0.03] backdrop-blur-md p-4">
                    <h3 className="text-xs font-bold tracking-wider text-radar-green mb-3">信号配时方案</h3>
                    <div className="text-[10px] font-mono text-tactical-text mb-2">周期: <span className="text-tactical-highlight">{signalPlan.cycle_seconds}s</span></div>
                    {signalPlan.phases?.map((p) => <div key={p.phase_id} className="flex justify-between text-[10px]"><span className="text-tactical-text">{p.name}</span><span className="font-mono text-radar-green">{p.green_seconds}s</span></div>)}
                  </div>
                )}
                {selectedReport && <FlowForecastCard locationName={selectedReport.location} />}
                {selectedReport && <MultiSourcePanel locationName={selectedReport.location} />}
                <div className="mt-4 space-y-2">
                  <div className="flex items-center gap-2"><div className="h-px flex-1 bg-gradient-to-r from-transparent via-tactical-border to-transparent" /><span className="text-[10px] font-bold uppercase tracking-[0.2em] text-tactical-text">高级战术操作</span><div className="h-px flex-1 bg-gradient-to-r from-transparent via-tactical-border to-transparent" /></div>
                  <button onClick={runGreenWave} disabled={gwLoading} className="w-full flex items-center justify-between rounded-lg border border-radar-green/20 bg-radar-green/5 px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-radar-green hover:bg-radar-green/10 transition-all"><Route className="h-3.5 w-3.5" />{gwLoading ? "优化中..." : "干线绿波优化"}</button>
                  {greenWaveResult && !greenWaveResult.error && <div className="rounded-lg border border-radar-green/20 bg-radar-green/5 p-2 text-[10px] font-mono"><div>公共周期: {greenWaveResult.common_cycle}s | 带宽: {greenWaveResult.bandwidth_pct}%</div><div>求解器: {greenWaveResult.solver_status}</div></div>}
                  {greenWaveResult?.error && <div className="text-[10px] text-danger-red">{greenWaveResult.error}{greenWaveResult.needLogin && <button onClick={handleLogin} className="ml-1 underline text-alert-yellow">去登录</button>}</div>}
                  <button onClick={runPriorityPassage} disabled={priLoading} className="w-full flex items-center justify-between rounded-lg border border-alert-yellow/20 bg-alert-yellow/5 px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-alert-yellow hover:bg-alert-yellow/10 transition-all"><ShieldAlert className="h-3.5 w-3.5" />{priLoading ? "处理中..." : "特勤优先通行"}</button>
                  {priorityResult && !priorityResult.error && <div className="rounded-lg border border-alert-yellow/20 bg-alert-yellow/5 p-2 text-[10px] font-mono text-tactical-text">节省 {priorityResult.summary?.totalTimeSavedSeconds || 0}s | {priorityResult.summary?.totalSections || 0} 路段</div>}
                  {priorityResult?.error && <div className="text-[10px] text-danger-red">{priorityResult.error}{priorityResult.needLogin && <button onClick={handleLogin} className="ml-1 underline text-alert-yellow">去登录</button>}</div>}
                </div>
              </div>
            )
          )}

          {/* V3.1 常驻面板 — 无需选中路口 */}
          <SignalControlLevels />
          <SignalCompatPanel />

          {activeRightTab === "vision" && (
            <div className="space-y-3">
              <div className="rounded-xl border border-white/5 bg-white/[0.02] backdrop-blur-md overflow-hidden">
                <input ref={visionFileInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleVisionFileSelect} className="hidden" />
                {!visionPreviewUrl ? (
                  <div onClick={() => visionFileInputRef.current?.click()} className="cursor-pointer p-6 text-center hover:bg-white/[0.05] transition-colors"><ImageIcon className="h-8 w-8 text-tactical-text/20 mx-auto mb-2" /><p className="text-[10px] text-tactical-text/40 font-mono">点击上传实景情报图片</p><p className="text-[8px] text-tactical-text/20 mt-1">JPG/PNG/WEBP · 最大 10MB</p></div>
                ) : (
                  <div className="relative"><img src={visionPreviewUrl} alt="预览" className="w-full aspect-video object-contain bg-black/60" /><div className="absolute bottom-0 left-0 right-0 bg-black/60 backdrop-blur-sm px-2 py-1 flex justify-between"><span className="text-[9px] text-tactical-text truncate max-w-[180px]">{visionFile?.name}</span><button onClick={() => visionFileInputRef.current?.click()} className="text-[9px] text-radar-green hover:underline">更换</button></div></div>
                )}
              </div>
              {visionExif && (typeof visionExif.latitude === "number" || visionExif.dateTimeOriginal) && (
                <div className="grid grid-cols-2 gap-2 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2">
                  {visionExif.dateTimeOriginal && <div className="flex items-center gap-1.5 text-[10px] text-tactical-text"><Clock className="h-3 w-3 text-radar-green shrink-0" /><span className="font-mono truncate">{new Date(visionExif.dateTimeOriginal).toLocaleString("zh-CN")}</span></div>}
                  {typeof visionExif.latitude === "number" && <div className="flex items-center gap-1.5 text-[10px] text-tactical-text"><MapPin className="h-3 w-3 text-radar-green shrink-0" /><span className="font-mono">{visionExif.latitude.toFixed(5)},{visionExif.longitude?.toFixed(5)}</span></div>}
                </div>
              )}
              <textarea value={visionPrompt} onChange={e => setVisionPrompt(e.target.value)} rows={4} className="w-full rounded-lg border border-green-500/20 bg-white/[0.02] backdrop-blur-md px-3 py-2.5 text-xs text-green-400 font-mono outline-none resize-none focus:border-green-500/40 placeholder:text-tactical-text/20" placeholder="请输入拥堵路口名称、坐标或现场情况描述..." />
              <button onClick={submitVision} disabled={!visionFile || visionLoading} className="w-full rounded-lg bg-radar-green/10 border border-radar-green/20 py-2 text-[10px] font-bold text-radar-green hover:bg-radar-green/20 transition-all disabled:opacity-30">{visionLoading ? "诊断中..." : "提交情报分析"}</button>
              {visionError && <div className="rounded-lg border border-danger-red/20 bg-danger-red/5 p-2 text-[9px] text-danger-red">{visionError}</div>}
              {visionReport && <div className="rounded-xl border border-radar-green/20 bg-radar-green/5 p-3"><h4 className="text-[10px] text-radar-green font-bold mb-2">诊断报告</h4><pre className="text-[9px] text-tactical-text/70 whitespace-pre-wrap font-mono">{JSON.stringify(visionReport, null, 2)}</pre></div>}
            </div>
          )}
          </Suspense>
        </div>
      </aside>

      {/* 案卷抽屉 */}
      <div className={`fixed inset-y-0 right-0 w-96 max-w-full z-50 transform transition-transform duration-300 ${showHistory ? "translate-x-0" : "translate-x-full"}`}><SituationalHistoryLog onClose={() => dispatch({ type: "TOGGLE_HISTORY" })} operatorName={operatorName} /></div>
      {showHistory && <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40" onClick={() => dispatch({ type: "TOGGLE_HISTORY" })} />}

      {/* 底栏 */}
      <div className="absolute bottom-0 left-0 right-0 z-10 border-t border-white/5 bg-[#0D1117]/60 backdrop-blur-sm">
        <div className="px-4 py-2 flex items-center justify-between">
          <span className="text-[9px] text-tactical-text/30 font-mono">SYS.VER 3.1.0 | MODEL: VISION-LLM-v3 | DQN | Prophet | RL-625</span>
          <span className="text-[9px] text-tactical-text/30 font-mono">数脉交管 · 全国赛事专用版本</span>
        </div>
      </div>
    </div>
  );
}
