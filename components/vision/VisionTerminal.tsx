"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { parse as parseExif } from "exifr";
import {
  Upload,
  Scan,
  Trash2,
  Image as ImageIcon,
  AlertCircle,
  Crosshair,
  MapPin,
  Clock,
  Radio,
} from "lucide-react";
import { AnalysisPhase, DiagnosisReport, ExifMeta } from "@/lib/types";
import ScanAnimation from "./ScanAnimation";
import TacticalReportCard from "./TacticalReportCard";

function translateError(raw: string): string {
  if (raw.includes("1210") || raw.includes("解析错误") || raw.includes("图片输入格式")) {
    return "未能识别到路口交通画面，请确认上传的是现场拍摄的交通照片（JPG/PNG），不要上传其他类型的图片。";
  }
  if (raw.includes("ENOTFOUND") || raw.includes("NetworkError") || raw.includes("Failed to fetch")) {
    return '网络连接异常，请检查网络后点击「清空」重新上传。如问题持续，请联系技术科。';
  }
  if (raw.includes("[500]") || raw.includes("模型推演失败")) {
    return "分析服务暂时不可用，请稍后重新上传。如频繁出现请联系技术科。";
  }
  return '分析过程中出现意外错误，请点击「清空」后重新上传。如无法解决，请联系技术支持。';
}

interface BBoxOverlayProps {
  bbox: [number, number, number, number];
  imageRef: React.RefObject<HTMLImageElement | null>;
  containerRef: React.RefObject<HTMLDivElement | null>;
}

function BBoxOverlay({ bbox, imageRef, containerRef }: BBoxOverlayProps) {
  const [rect, setRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);

  useEffect(() => {
    function compute() {
      const img = imageRef.current;
      const container = containerRef.current;
      if (!img || !container || !img.naturalWidth || !img.naturalHeight) return;

      const cw = container.clientWidth;
      const ch = container.clientHeight;
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;

      const containerAspect = cw / ch;
      const imageAspect = iw / ih;

      let rw: number, rh: number, ox: number, oy: number;

      if (imageAspect > containerAspect) {
        rw = cw;
        rh = cw / imageAspect;
        ox = 0;
        oy = (ch - rh) / 2;
      } else {
        rh = ch;
        rw = ch * imageAspect;
        ox = (cw - rw) / 2;
        oy = 0;
      }

      setRect({
        left: ox + bbox[0] * rw,
        top: oy + bbox[1] * rh,
        width: bbox[2] * rw,
        height: bbox[3] * rh,
      });
    }

    compute();
    window.addEventListener("resize", compute);
    return () => window.removeEventListener("resize", compute);
  }, [bbox, imageRef, containerRef]);

  if (!rect || rect.width <= 0 || rect.height <= 0) return null;

  return (
    <div
      className="absolute pointer-events-none"
      style={{
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      }}
    >

      <div className="absolute inset-0 border border-danger-red/80 shadow-[0_0_12px_rgba(255,51,102,0.6)] animate-pulse" />

      <div className="absolute -left-1 -top-1 h-2.5 w-2.5 border-l-2 border-t-2 border-danger-red" />
      <div className="absolute -right-1 -top-1 h-2.5 w-2.5 border-r-2 border-t-2 border-danger-red" />
      <div className="absolute -left-1 -bottom-1 h-2.5 w-2.5 border-l-2 border-b-2 border-danger-red" />
      <div className="absolute -right-1 -bottom-1 h-2.5 w-2.5 border-r-2 border-b-2 border-danger-red" />

      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{ width: Math.max(12, rect.width * 0.2), height: Math.max(12, rect.height * 0.2) }}
      >
        <div className="absolute left-1/2 top-0 h-full w-px bg-danger-red/60 -translate-x-1/2" />
        <div className="absolute left-0 top-1/2 h-px w-full bg-danger-red/60 -translate-y-1/2" />
      </div>

      <div className="absolute -top-5 left-0 bg-danger-red/90 px-1 py-0.5 text-[9px] font-bold text-white uppercase tracking-wider"
        style={{ whiteSpace: "nowrap" }}
      >
        拥堵锚点
      </div>
    </div>
  );
}

function TypewriterText({ text, delay = 0 }: { text: string; delay?: number }) {
  const [display, setDisplay] = useState("");

  useEffect(() => {
    let idx = 0;
    let interval: ReturnType<typeof setInterval>;
    const timer = setTimeout(() => {
      interval = setInterval(() => {
        idx++;
        setDisplay(text.slice(0, idx));
        if (idx >= text.length) clearInterval(interval);
      }, 30);
    }, delay);
    return () => {
      clearTimeout(timer);
      if (interval) clearInterval(interval);
    };
  }, [text, delay]);

  return (
    <span className="font-mono">
      {display}
      <span className="inline-block w-0.5 h-3 bg-radar-green ml-0.5 animate-pulse" />
    </span>
  );
}

export default function VisionTerminal() {
  const [phase, setPhase] = useState<AnalysisPhase>("idle");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [report, setReport] = useState<DiagnosisReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [location, setLocation] = useState("通州区新华东街与中山大街交汇口");
  const [exif, setExif] = useState<ExifMeta | null>(null);
  const [engine, setEngine] = useState<"turbo" | "pro">("pro");
  const [engineUsed, setEngineUsed] = useState<"turbo" | "pro" | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const extractExif = useCallback(async (file: File) => {
    try {
      const data = await parseExif(file, {
        gps: true,
        exif: true,
        iptc: false,
        icc: false,
      });

      const meta: ExifMeta = {};
      if (data?.DateTimeOriginal) {
        const dt =
          data.DateTimeOriginal instanceof Date
            ? data.DateTimeOriginal
            : new Date(data.DateTimeOriginal as string);
        if (!isNaN(dt.getTime())) meta.dateTimeOriginal = dt.toISOString();
      }
      if (typeof data?.latitude === "number") meta.latitude = data.latitude;
      if (typeof data?.longitude === "number") meta.longitude = data.longitude;

      setExif(Object.keys(meta).length > 0 ? meta : null);
    } catch {
      setExif(null);
    }
  }, []);

  const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
  const MAX_SIZE = 10 * 1024 * 1024;

  const validateFile = (file: File): string | null => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return "仅支持 JPG / PNG / WEBP 格式的实景情报图";
    }
    if (file.size > MAX_SIZE) {
      return "单张情报图不得超过 10MB";
    }
    return null;
  };

  const handleFileSelect = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const err = validateFile(file);
      if (err) {
        setError(err);
        return;
      }

      setError(null);
      setSelectedFile(file);
      setReport(null);
      setExif(null);
      setPhase("uploading");

      const reader = new FileReader();
      reader.onload = () => {
        setPreviewUrl(reader.result as string);
        setPhase("idle");
      };
      reader.readAsDataURL(file);

      await extractExif(file);
    },
    [extractExif]
  );

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer.files?.[0];
      if (!file) return;

      const err = validateFile(file);
      if (err) {
        setError(err);
        return;
      }

      setError(null);
      setSelectedFile(file);
      setReport(null);
      setExif(null);
      setPhase("uploading");

      const reader = new FileReader();
      reader.onload = () => {
        setPreviewUrl(reader.result as string);
        setPhase("idle");
      };
      reader.readAsDataURL(file);

      await extractExif(file);
    },
    [extractExif]
  );

  const handleAnalyze = useCallback(async () => {
    if (!selectedFile) return;

    setPhase("scanning");
    setError(null);

    try {
      const formData = new FormData();
      formData.append("image", selectedFile);
      formData.append("location", location);
      formData.append("engine", engine);
      if (exif) {
        formData.append("exif", JSON.stringify(exif));
      }

      setPhase("analyzing");

      const res = await fetch("/api/vision-analyze", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || `解析请求失败 [${res.status}]`);
      }

      setReport(data.report as DiagnosisReport);
      setEngineUsed((data.engineUsed as "turbo" | "pro") ?? null);
      setPhase("complete");
    } catch (err) {
      console.error("态势解析异常:", err);
      setError(translateError(err instanceof Error ? err.message : String(err)));
      setPhase("error");
    }
  }, [selectedFile, location, exif, engine]);

  const handleReset = useCallback(() => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setReport(null);
    setError(null);
    setExif(null);
    setEngineUsed(null);
    setPhase("idle");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  const isAnalyzing = phase === "scanning" || phase === "analyzing";
  const rootCauseBbox = report?.rootCause[0]?.bbox;

  return (
    <div className="tactical-panel corner-accent relative overflow-hidden">

      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-radar-green/20 to-transparent" />

      <div className="border-b border-tactical-border/60 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Crosshair className="h-4 w-4 text-radar-green" />
          <span className="text-xs font-bold uppercase tracking-widest text-radar-green">
            视觉情报诊断终端
          </span>
          {phase === "complete" && (
            <span className="relative inline-flex h-2 w-2 ml-1">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-radar-green opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-radar-green" />
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {phase !== "idle" && phase !== "uploading" && (
            <button
              onClick={handleReset}
              className="flex items-center gap-1 rounded-sm border border-tactical-border px-2 py-1 text-[10px] text-tactical-text transition-colors hover:border-danger-red/50 hover:text-danger-red"
            >
              <Trash2 className="h-3 w-3" />
              清空
            </button>
          )}
        </div>
      </div>

      <div className="p-4">
        {!previewUrl ? (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className="relative cursor-pointer rounded-sm border border-tactical-border/60 bg-[#0a0a0a]/40 p-8 text-center transition-all hover:border-radar-green/40 hover:bg-radar-green/[0.02] group"
          >

            <div className="absolute top-0 left-0 h-4 w-4 border-l border-t border-radar-green/30 group-hover:border-radar-green/60 transition-colors" />
            <div className="absolute top-0 right-0 h-4 w-4 border-r border-t border-radar-green/30 group-hover:border-radar-green/60 transition-colors" />
            <div className="absolute bottom-0 left-0 h-4 w-4 border-l border-b border-radar-green/30 group-hover:border-radar-green/60 transition-colors" />
            <div className="absolute bottom-0 right-0 h-4 w-4 border-r border-b border-radar-green/30 group-hover:border-radar-green/60 transition-colors" />

            <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-30">
              <div className="scan-line-h" />
            </div>

            <input
              ref={fileInputRef}
              id="file-upload"
              name="image"
              type="file"
              accept="image/*"
              onChange={handleFileSelect}
              className="hidden"
            />
            </div>
          ) : (
          <div className="relative rounded-sm border border-tactical-border/60 bg-[#0a0a0a]/40 overflow-hidden">
            <div className="absolute top-0 left-0 h-4 w-4 border-l border-t border-radar-green/40 z-20" />
            <div className="absolute top-0 right-0 h-4 w-4 border-r border-t border-radar-green/40 z-20" />
            <div className="absolute bottom-0 left-0 h-4 w-4 border-l border-b border-radar-green/40 z-20" />
            <div className="absolute bottom-0 right-0 h-4 w-4 border-r border-b border-radar-green/40 z-20" />

            <div ref={containerRef} className="relative aspect-video bg-tactical-bg">

              <img
                ref={imageRef}
                src={previewUrl}
                alt="实景情报预览"
                className="h-full w-full object-contain opacity-90"
              />

              <div className="absolute inset-0 scan-grid pointer-events-none" />

              {isAnalyzing && <ScanAnimation phase={phase as "scanning" | "analyzing"} />}

              {rootCauseBbox && phase === "complete" && (
                <BBoxOverlay
                  bbox={rootCauseBbox}
                  imageRef={imageRef}
                  containerRef={containerRef}
                />
              )}

              <div className="absolute bottom-0 left-0 right-0 bg-tactical-bg/80 backdrop-blur-sm border-t border-tactical-border/60 px-3 py-2 flex items-center justify-between">
                <div className="flex items-center gap-2 text-[10px] text-tactical-text">
                  <ImageIcon className="h-3 w-3" />
                  <span className="truncate max-w-[200px]">{selectedFile?.name}</span>
                  <span className="text-tactical-text/50">
                    ({((selectedFile?.size || 0) / 1024).toFixed(1)} KB)
                  </span>
                </div>
                {!isAnalyzing && phase !== "complete" && (
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="text-[10px] text-radar-green hover:underline"
                  >
                    更换图片
                  </button>
                )}
              </div>
            </div>

            <input
              ref={fileInputRef}
              id="file-upload"
              name="image"
              type="file"
              accept="image/*"
              onChange={handleFileSelect}
              className="hidden"
            />
          </div>
        )}
        {exif && (
          <div className="mt-3 grid grid-cols-2 gap-2 rounded-sm border border-tactical-border/60 bg-tactical-panel/50 px-3 py-2">
            {exif.dateTimeOriginal && (
              <div className="flex items-center gap-1.5 text-[10px] text-tactical-text">
                <Clock className="h-3 w-3 text-radar-green" />
                <span className="font-mono">{new Date(exif.dateTimeOriginal).toLocaleString("zh-CN")}</span>
              </div>
            )}
            {typeof exif.latitude === "number" && typeof exif.longitude === "number" && (
              <div className="flex items-center gap-1.5 text-[10px] text-tactical-text">
                <MapPin className="h-3 w-3 text-radar-green" />
                <span className="font-mono">
                  {exif.latitude.toFixed(5)},{exif.longitude.toFixed(5)}
                </span>
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-sm border border-danger-red/30 bg-danger-red/10 px-3 py-2 text-xs text-danger-red">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            {error}
          </div>
        )}

        {previewUrl && phase !== "complete" && (
          <div className="mt-3">
            <label htmlFor="location-input" className="block text-[10px] uppercase tracking-widest text-tactical-text mb-1.5">
              情报源坐标 / 路口名称
            </label>
            <input
              id="location-input"
              name="location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              disabled={isAnalyzing}
              className="w-full rounded-sm border border-tactical-border bg-[#0a0a0a]/60 px-3 py-2 text-xs text-tactical-highlight outline-none transition-all focus:border-radar-green/40 focus:shadow-[0_0_8px_rgba(0,255,136,0.1)] disabled:opacity-50"
              placeholder="请输入拥堵路口名称或坐标..."
            />
          </div>
        )}

        {previewUrl && phase !== "complete" && (
          <div className="mt-3">
            <label className="block text-[10px] uppercase tracking-widest text-tactical-text mb-1.5">
              分析模式
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEngine("turbo")}
                disabled={isAnalyzing}
                className={`flex flex-col items-center gap-1 rounded-sm border px-3 py-2.5 text-[10px] font-bold transition-all disabled:opacity-50 ${
                  engine === "turbo"
                    ? "border-radar-green/40 bg-radar-green/10 text-radar-green shadow-[0_0_8px_rgba(0,255,136,0.08)]"
                    : "border-tactical-border bg-transparent text-tactical-text/50 hover:border-radar-green/20"
                }`}
              >
                <span className="text-xs">⚡</span>
                <span className="uppercase tracking-wider">快速巡查</span>
                <span className="text-[8px] opacity-60">适合早晚高峰 · 秒级出结果</span>
              </button>
              <button
                type="button"
                onClick={() => setEngine("pro")}
                disabled={isAnalyzing}
                className={`flex flex-col items-center gap-1 rounded-sm border px-3 py-2.5 text-[10px] font-bold transition-all disabled:opacity-50 ${
                  engine === "pro"
                    ? "border-alert-yellow/40 bg-alert-yellow/10 text-alert-yellow shadow-[0_0_8px_rgba(255,204,0,0.08)]"
                    : "border-tactical-border bg-transparent text-tactical-text/50 hover:border-alert-yellow/20"
                }`}
              >
                <span className="text-xs">🧠</span>
                <span className="uppercase tracking-wider">深度分析</span>
                <span className="text-[8px] opacity-60">适合复杂拥堵 · 多等几秒更详细</span>
              </button>
            </div>
          </div>
        )}

        {previewUrl && phase !== "complete" && (
          <div className="mt-4 flex items-center gap-3">
            <button
              onClick={handleAnalyze}
              disabled={isAnalyzing}
              className={`flex flex-1 items-center justify-center gap-2 rounded-sm border px-4 py-2.5 text-sm font-bold uppercase tracking-wider transition-all ${
                isAnalyzing
                  ? "border-tactical-border bg-tactical-panel text-tactical-text cursor-not-allowed"
                  : "border-radar-green/40 bg-radar-green/10 text-radar-green hover:bg-radar-green/20 tactical-text-glow-green crt-glow"
              }`}
            >
              <Scan className="h-4 w-4" />
              {isAnalyzing ? "解析中..." : "执行态势解析"}
            </button>
          </div>
        )}
      </div>

      {report && phase === "complete" && (
        <div className="border-t border-tactical-border/60 p-4">
          <TacticalReportCard report={report} engineUsed={engineUsed} />
        </div>
      )}
    </div>
  );
}
