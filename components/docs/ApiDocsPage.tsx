"use client";

import { useMemo, useState, useEffect } from "react";
import {
  LayoutDashboard,
  ChevronRight,
  BookOpen,
  Copy,
  Check,
  Terminal,
  AlertTriangle,
  Radio,
} from "lucide-react";

function useBaseUrl(): string {
  const [url, setUrl] = useState(
    process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.shumai.traffic/api/v1/diagnose"
  );
  useEffect(() => {
    if (typeof window !== "undefined") {
      setUrl(`${window.location.origin}/api/v1/diagnose`);
    }
  }, []);
  return url;
}

function useCurlExample(): string {
  const baseUrl = useBaseUrl();
  return useMemo(
    () =>
      `curl -X POST ${baseUrl} \\\n  -H "Authorization: Bearer sk-shumai-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" \\\n  -H "Content-Type: application/json" \\\n  -d '{\n    "imageUrl": "https://example.com/traffic.jpg",\n    "location": "Zhongshan-Jiefang",\n    "engine": "pro"\n  }'`,
    [baseUrl]
  );
}

const FIELDS = [
  {
    name: "imageUrl",
    type: "string",
    required: "可选",
    desc: "公网可访问的图片地址。与 imageBase64 二选一。",
  },
  {
    name: "imageBase64",
    type: "string",
    required: "可选",
    desc: "Base64 编码的图片数据。若不含 data:image/xxx;base64, 前缀会自动拼接。",
  },
  {
    name: "location",
    type: "string",
    required: "可选",
    desc: "拥堵路口位置描述，用于归档溯源。",
  },
  {
    name: "exifMeta",
    type: "object",
    required: "可选",
    desc: "EXIF 时空元数据，包含 dateTimeOriginal、latitude、longitude。",
  },
  {
    name: "engine",
    type: `"turbo" | "pro"`,
    required: "可选",
    desc: "推理引擎选择。turbo=极速并发(glm-4v-flash)，pro=旗舰精推(glm-4v-plus)。默认 pro。",
  },
];

const RESPONSE_FIELDS = [
  { name: "code", type: "number", desc: "业务状态码：200 成功，401 鉴权失败，400 参数错误，500 系统故障" },
  { name: "msg", type: "string", desc: "人类可读的状态说明" },
  { name: "data", type: "object | null", desc: "成功时返回诊断决议对象，失败时为 null" },
];

const DATA_FIELDS = [
  { name: "diagnosticId", type: "string", desc: "诊断记录唯一 ID（UUID）" },
  { name: "rootCause", type: "string", desc: "拥堵根因分析" },
  { name: "intervention", type: "string", desc: "干预策略建议" },
  { name: "confidence", type: "number", desc: "模型置信度，范围 0-100" },
  { name: "severity", type: "string", desc: "严重程度：LOW | MEDIUM | HIGH" },
  { name: "estimatedClearanceTime", type: "string", desc: "预计疏导耗时" },
  { name: "secondaryRisk", type: "string", desc: "次生风险评估" },
  { name: "resourceAllocation", type: "string[]", desc: "建议调配资源列表" },
  { name: "bbox", type: "number[4]", desc: "目标框归一化坐标 [x, y, width, height]" },
  { name: "createdAt", type: "string", desc: "诊断创建时间（ISO 8601）" },
  { name: "engineUsed", type: "string", desc: "实际调用的引擎版本：turbo 或 pro" },
];

const ERROR_CODES = [
  { code: 200, msg: "态势解析完成" },
  { code: 400, msg: "参数错误：请求体 JSON 解析失败 或 缺少必要字段" },
  { code: 401, msg: "鉴权失败：缺少 Authorization 头、密钥不存在或已被吊销" },
  { code: 413, msg: "图片体积超限：单张不得超过 10MB" },
  { code: 500, msg: "系统级故障：模型推演失败或作战档案归档失败" },
  { code: 502, msg: "态势解析失败：视觉大模型推理异常" },
];

function ProtocolHeader({
  icon: Icon,
  label,
  color,
}: {
  icon: React.ElementType;
  label: string;
  color: "green" | "yellow" | "red";
}) {
  const colorMap = {
    green: "text-radar-green border-b-radar-green/20",
    yellow: "text-alert-yellow border-b-alert-yellow/20",
    red: "text-danger-red border-b-danger-red/20",
  };
  return (
    <div className={`border-b border-tactical-border/60 px-4 py-3 flex items-center gap-2 ${colorMap[color]}`}>
      <Icon className="h-4 w-4" />
      <span className="text-xs font-bold uppercase tracking-widest">
        {label}
      </span>
    </div>
  );
}

export default function ApiDocsPage() {
  const [copied, setCopied] = useState(false);
  const baseUrl = useBaseUrl();
  const curlExample = useCurlExample();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(curlExample);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
    }
  };

  return (
    <div className="space-y-6">

      <div className="flex items-center gap-2 text-xs text-tactical-text">
        <LayoutDashboard className="h-3 w-3" />
        <span className="uppercase tracking-wider">开发者控制台</span>
        <ChevronRight className="h-3 w-3" />
        <span className="font-bold text-tactical-highlight tracking-wider">开发文档</span>
      </div>

      <div className="tactical-panel corner-accent overflow-hidden">
        <ProtocolHeader icon={BookOpen} label="接口概览" color="green" />
        <div className="p-4 space-y-4">
          <div className="flex items-center gap-2 text-sm text-tactical-highlight">
            <span className="rounded-sm bg-radar-green/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-radar-green border border-radar-green/20">
              POST
            </span>
            <code className="font-mono text-xs">/api/v1/diagnose</code>
          </div>
          <p className="text-xs leading-relaxed text-tactical-text">
            数脉交管开放接口中枢 V3。面向外部警务系统、移动端及第三方平台提供标准化 RESTful 诊断能力。
            上传交通路口实景图，返回微循环拥堵根因诊断与干预策略推演决议。
          </p>
          <div className="text-[10px] text-tactical-text/50 font-mono flex items-center gap-2">
            <Radio className="h-3 w-3" />
            基础 URL: <span suppressHydrationWarning>{baseUrl}</span>
          </div>
        </div>
      </div>

      <div className="tactical-panel corner-accent overflow-hidden">
        <ProtocolHeader icon={Terminal} label="请求头" color="yellow" />
        <div className="p-4 overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[420px]">
            <thead className="text-tactical-text/60">
              <tr>
                <th className="pb-2 font-medium uppercase tracking-wider">Header</th>
                <th className="pb-2 font-medium uppercase tracking-wider">必填</th>
                <th className="pb-2 font-medium uppercase tracking-wider">说明</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-tactical-border/40">
              <tr>
                <td className="py-2 font-mono text-tactical-highlight">Authorization</td>
                <td className="py-2 text-radar-green">是</td>
                <td className="py-2 text-tactical-text">Bearer &lt;API_KEY&gt;，从控制台「API 密钥」页获取</td>
              </tr>
              <tr>
                <td className="py-2 font-mono text-tactical-highlight">Content-Type</td>
                <td className="py-2 text-radar-green">是</td>
                <td className="py-2 text-tactical-text">application/json</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="tactical-panel corner-accent overflow-hidden">
        <ProtocolHeader icon={Terminal} label="请求体字段" color="yellow" />
        <div className="p-4 overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[480px]">
            <thead className="text-tactical-text/60">
              <tr>
                <th className="pb-2 font-medium uppercase tracking-wider">字段</th>
                <th className="pb-2 font-medium uppercase tracking-wider">类型</th>
                <th className="pb-2 font-medium uppercase tracking-wider">必填</th>
                <th className="pb-2 font-medium uppercase tracking-wider">说明</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-tactical-border/40">
              {FIELDS.map((f) => (
                <tr key={f.name}>
                  <td className="py-2 font-mono text-tactical-highlight">{f.name}</td>
                  <td className="py-2 text-tactical-text/60">{f.type}</td>
                  <td className="py-2 text-tactical-text/60">{f.required}</td>
                  <td className="py-2 text-tactical-text">{f.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="tactical-panel corner-accent overflow-hidden">
        <div className="border-b border-tactical-border/60 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-radar-green" />
            <span className="text-xs font-bold uppercase tracking-widest text-radar-green">
              cURL 示例
            </span>
          </div>
          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-sm border border-tactical-border bg-tactical-panel px-2 py-1.5 text-[10px] text-tactical-text transition-colors hover:border-radar-green/30 hover:text-radar-green"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-radar-green" />
                已复制
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                复制
              </>
            )}
          </button>
        </div>
        <div className="code-fluorescent overflow-x-auto">
          <pre className="p-4 text-[11px] leading-relaxed font-mono text-tactical-highlight">
            {curlExample}
          </pre>
        </div>
      </div>

      <div className="tactical-panel corner-accent overflow-hidden">
        <ProtocolHeader icon={BookOpen} label="响应体结构" color="yellow" />
        <div className="p-4 space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[420px]">
              <thead className="text-tactical-text/60">
                <tr>
                  <th className="pb-2 font-medium uppercase tracking-wider">字段</th>
                  <th className="pb-2 font-medium uppercase tracking-wider">类型</th>
                  <th className="pb-2 font-medium uppercase tracking-wider">说明</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-tactical-border/40">
                {RESPONSE_FIELDS.map((f) => (
                  <tr key={f.name}>
                    <td className="py-2 font-mono text-tactical-highlight">{f.name}</td>
                    <td className="py-2 text-tactical-text/60">{f.type}</td>
                    <td className="py-2 text-tactical-text">{f.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="text-[10px] uppercase tracking-wider text-tactical-text/50 mt-4 mb-2">
            data 对象字段
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[420px]">
              <thead className="text-tactical-text/60">
                <tr>
                  <th className="pb-2 font-medium uppercase tracking-wider">字段</th>
                  <th className="pb-2 font-medium uppercase tracking-wider">类型</th>
                  <th className="pb-2 font-medium uppercase tracking-wider">说明</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-tactical-border/40">
                {DATA_FIELDS.map((f) => (
                  <tr key={f.name}>
                    <td className="py-2 font-mono text-tactical-highlight">{f.name}</td>
                    <td className="py-2 text-tactical-text/60">{f.type}</td>
                    <td className="py-2 text-tactical-text">{f.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="tactical-panel corner-accent overflow-hidden">
        <ProtocolHeader icon={AlertTriangle} label="状态码与错误说明" color="red" />
        <div className="p-4 overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[360px]">
            <thead className="text-tactical-text/60">
              <tr>
                <th className="pb-2 font-medium uppercase tracking-wider">Code</th>
                <th className="pb-2 font-medium uppercase tracking-wider">说明</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-tactical-border/40">
              {ERROR_CODES.map((e) => (
                <tr key={e.code}>
                  <td className="py-2 font-mono font-bold">
                    <span
                      className={
                        e.code === 200
                          ? "text-radar-green"
                          : e.code < 500
                          ? "text-alert-yellow"
                          : "text-danger-red"
                      }
                    >
                      {e.code}
                    </span>
                  </td>
                  <td className="py-2 text-tactical-text">{e.msg}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
