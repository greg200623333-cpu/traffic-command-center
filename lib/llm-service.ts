import { VISION_DIAGNOSIS_SYSTEM_PROMPT } from "./prompts";
import { ExifMeta } from "./types";

export interface LLMDiagnosisResult {
  rootCause: string;
  intervention: string;
  confidence: number;
  severity: "LOW" | "MEDIUM" | "HIGH";
  estimatedClearanceTime: string;
  secondaryRisk: string;
  resourceAllocation: string[];
  bbox: [number, number, number, number];
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface AnalysisResult {
  diagnosis: LLMDiagnosisResult;
  tokens: TokenUsage;
  engineUsed: "turbo" | "pro";
}

const ZHIPU_API_BASE = "https://open.bigmodel.cn/api/paas/v4/chat/completions";

const PRO_MODEL = "glm-4v-plus";
const TURBO_MODEL = "glm-4v-flash";

const TURBO_SYSTEM_PROMPT = `
你现在是「数脉交管——Vision-Turbo 极速并发引擎」的 core inference engine。
你的唯一使命是：牺牲深度推理，换取极速响应。在毫秒级时间内对交通路口画面做出最精简的诊断。

## 输出约束
- 禁止输出 markdown 代码块、解释性文字、问候语或总结。
- 输出必须是可被 JSON.parse() 直接解析的单一对象字符串。
- 仅输出以下 5 个字段，禁止输出任何其他字段：

{
  "rootCause": string,
  "intervention": string,
  "confidence": number,
  "severity": "LOW" | "MEDIUM" | "HIGH",
  "bbox": [number, number, number, number]
}

## 极简原则
- rootCause 不得超过 30 个汉字。
- intervention 不得超过 25 个汉字。
- confidence 基于画面清晰度快速判定：清晰 ≥85，一般 70-84，模糊 <70。
- severity 快速分级：无拥堵→LOW，有排队→MEDIUM，严重堵塞→HIGH。
- bbox 精确框定 rootCause 核心实体；若 rootCause 为全域因素，返回 [0.2, 0.2, 0.6, 0.6]。
`.trim();

function getZhipuApiKey(): string {
  const key = process.env.ZHIPU_API_KEY;
  if (!key) {
    throw new Error("Missing env: ZHIPU_API_KEY");
  }
  return key;
}

function sanitizeJson(raw: string): string {
  let cleaned = raw.trim();
  if (cleaned.startsWith("```json")) cleaned = cleaned.slice(7);
  else if (cleaned.startsWith("```")) cleaned = cleaned.slice(3);
  if (cleaned.endsWith("```")) cleaned = cleaned.slice(0, -3);
  cleaned = cleaned.trim();
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned;
}

function buildExifContext(exif: ExifMeta | null): string {
  if (!exif) return "【EXIF 时空情报】未提取到有效 EXIF 元数据，仅基于视觉画面进行推演。";
  const lines: string[] = ["【EXIF 时空情报】"];
  if (exif.dateTimeOriginal) {
    const dt = new Date(exif.dateTimeOriginal);
    const hour = dt.getHours();
    const period =
      (hour >= 7 && hour <= 9) || (hour >= 17 && hour <= 19)
        ? "早晚高峰"
        : hour >= 11 && hour <= 13
        ? "午间平峰"
        : "平峰";
    lines.push(`- 拍摄时间: ${exif.dateTimeOriginal} (${period})`);
  }
  if (typeof exif.latitude === "number" && typeof exif.longitude === "number") {
    lines.push(`- GPS 坐标: ${exif.latitude.toFixed(6)}, ${exif.longitude.toFixed(6)}`);
  }
  return lines.join("\n");
}

function fillTurboDefaults(partial: Record<string, unknown>): LLMDiagnosisResult {
  const bboxArr = Array.isArray(partial.bbox) ? (partial.bbox as number[]) : [0.2, 0.2, 0.6, 0.6];
  const safeBbox: [number, number, number, number] = [
    Math.max(0, Math.min(1, bboxArr[0] ?? 0.2)),
    Math.max(0, Math.min(1, bboxArr[1] ?? 0.2)),
    Math.max(0, Math.min(1, bboxArr[2] ?? 0.6)),
    Math.max(0, Math.min(1, bboxArr[3] ?? 0.6)),
  ];

  const severity = ["LOW", "MEDIUM", "HIGH"].includes(partial.severity as string)
    ? (partial.severity as "LOW" | "MEDIUM" | "HIGH")
    : "MEDIUM";

  return {
    rootCause: typeof partial.rootCause === "string" ? partial.rootCause : "画面异常，根因待人工复核",
    intervention: typeof partial.intervention === "string" ? partial.intervention : "建议派遣就近巡逻单元现场处置",
    confidence: (() => {
      const c = partial.confidence as number;
      if (typeof c === "number" && Number.isFinite(c)) {
        return Number(c.toFixed(1));
      }
      return 75.0;
    })(),
    severity,
    estimatedClearanceTime: "5 mins",
    secondaryRisk: "Turbo 模式未启用次生风险推演",
    resourceAllocation: ["自动巡逻单元 x1"],
    bbox: safeBbox,
  };
}

export async function analyzeTrafficImage(
  imageSource: string,
  exif: ExifMeta | null = null,
  engine: "turbo" | "pro" = "pro"
): Promise<AnalysisResult> {
  const apiKey = getZhipuApiKey();
  const exifContext = buildExifContext(exif);

  const isTurbo = engine === "turbo";
  const model = isTurbo ? TURBO_MODEL : PRO_MODEL;
  const systemPrompt = isTurbo ? TURBO_SYSTEM_PROMPT : VISION_DIAGNOSIS_SYSTEM_PROMPT;
  const maxTokens = isTurbo ? 400 : 1200;

  const payload = {
    model,
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `【数脉交管态势解析请求】\n${exifContext}\n请对以下交通路口实景图执行${isTurbo ? "极速" : "深度"}微循环拥堵根因诊断${isTurbo ? "，追求极简输出" : "与干预策略推演"}。`,
          },
          {
            type: "image_url",
            image_url: { url: imageSource },
          },
        ],
      },
    ],
    temperature: 0.2,
    max_tokens: maxTokens,
    top_p: 0.8,
  };

  const res = await fetch(ZHIPU_API_BASE, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`智谱 API 请求失败 [${res.status}]: ${errorBody}`);
  }

  const json = await res.json();
  const rawContent: string | undefined = json.choices?.[0]?.message?.content;

  if (!rawContent) {
    throw new Error("智谱 API 返回内容为空，无法解析诊断决议");
  }

  const sanitized = sanitizeJson(rawContent);

  let parsed: unknown;
  try {
    parsed = JSON.parse(sanitized);
  } catch (err) {
    console.error("LLM JSON 解析失败，原始内容:", rawContent);
    throw new Error(
      `视觉大模型输出格式异常: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  const data = parsed as Record<string, unknown>;
  const usage = json.usage as Record<string, number> | undefined;
  const tokens: TokenUsage = {
    promptTokens: usage?.prompt_tokens ?? 0,
    completionTokens: usage?.completion_tokens ?? 0,
    totalTokens: usage?.total_tokens ?? 0,
  };

  if (isTurbo) {
    if (
      typeof data.rootCause !== "string" ||
      typeof data.intervention !== "string" ||
      !Array.isArray(data.bbox)
    ) {
      console.error("Turbo LLM 字段校验失败:", data);
      throw new Error("Turbo 视觉大模型返回的 JSON 缺少核心字段");
    }
    const diagnosis = fillTurboDefaults(data);
    return { diagnosis, tokens, engineUsed: "turbo" };
  }

  if (
    typeof data.rootCause !== "string" ||
    typeof data.intervention !== "string" ||
    typeof data.confidence !== "number" ||
    !["LOW", "MEDIUM", "HIGH"].includes(data.severity as string) ||
    typeof data.estimatedClearanceTime !== "string" ||
    typeof data.secondaryRisk !== "string" ||
    !Array.isArray(data.resourceAllocation) ||
    !Array.isArray(data.bbox)
  ) {
    console.error("LLM 字段校验失败:", data);
    throw new Error("视觉大模型返回的 JSON 字段类型不符合 V2 接口契约");
  }

  const bboxArr = data.bbox as number[];
  if (bboxArr.length !== 4 || bboxArr.some((v) => v < 0 || v > 1)) {
    console.error("LLM BBOX 范围异常:", bboxArr);
    throw new Error("视觉大模型返回的 bbox 坐标超出 [0,1] 归一化范围");
  }

  const diagnosis: LLMDiagnosisResult = {
    rootCause: data.rootCause,
    intervention: data.intervention,
    confidence: Number.isFinite(data.confidence) ? Number((data.confidence as number).toFixed(1)) : 50.0,
    severity: data.severity as "LOW" | "MEDIUM" | "HIGH",
    estimatedClearanceTime: data.estimatedClearanceTime,
    secondaryRisk: data.secondaryRisk,
    resourceAllocation: (data.resourceAllocation as unknown[]).filter(
      (v): v is string => typeof v === "string"
    ),
    bbox: bboxArr as [number, number, number, number],
  };

  return { diagnosis, tokens, engineUsed: "pro" };
}
