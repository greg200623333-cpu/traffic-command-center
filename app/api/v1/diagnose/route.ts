import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import {
  analyzeTrafficImage,
  AnalysisResult,
  LLMDiagnosisResult,
} from "@/lib/llm-service";
import { ExifMeta, DiagnosisReport, ESGMetrics, LLM_SEVERITY_MAP } from "@/lib/types";
import { checkIpLimit, checkApiKeyLimit, visionIpLimiter } from "@/lib/rate-limiter";
import { corsOptionsResponse, withCors } from "@/lib/cors";
import { estimateESGFromLLM } from "@/lib/esg-calculator";

export async function OPTIONS(req: NextRequest) {
  return corsOptions(req);
}

class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}

class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

function corsOptions(req: NextRequest) {
  return corsOptionsResponse(req);
}

function withCorsHeaders(req: NextRequest, res: NextResponse): NextResponse {
  return withCors(req, res);
}

async function authenticate(
  req: NextRequest
): Promise<{ key: string; agency_name: string }> {
  const authHeader = req.headers.get("authorization");

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AuthError("鉴权失败：请求头缺少 Authorization: Bearer <API_KEY>");
  }

  const apiKey = authHeader.slice(7).trim();
  if (!apiKey) {
    throw new AuthError("鉴权失败：Bearer Token 为空");
  }

  const { data: keyRecord, error } = await supabaseAdmin
    .from("api_keys")
    .select("id, key, agency_name, status")
    .eq("key", apiKey)
    .single();

  if (error || !keyRecord) {
    const keyHash1 = require("crypto").createHash("sha256").update(apiKey).digest("hex").slice(0, 8); console.warn("[OpenAPI] 非法密钥尝试接入:", keyHash1);
    throw new AuthError("鉴权失败：API 密钥不存在");
  }

  if (keyRecord.status !== "active") {
    console.warn("[OpenAPI] 已吊销密钥尝试接入:", keyRecord.agency_name);
    throw new AuthError(
      `鉴权失败：API 密钥已被吊销 (status: ${keyRecord.status})`
    );
  }

  return {
    key: keyRecord.key as string,
    agency_name: keyRecord.agency_name as string,
  };
}

interface ParsedPayload {
  
  imageSource: string;
  
  imageUrlForDb: string;
  exif: ExifMeta | null;
  location: string;
  engine: "turbo" | "pro";
}

async function uploadBase64Image(rawBase64: string): Promise<string> {
  let base64Data = rawBase64.trim();
  let contentType = "image/jpeg";

  if (base64Data.startsWith("data:")) {
    const match = base64Data.match(/^data:(image\/[\w+]+);base64,/);
    if (match?.[1]) {
      contentType = match[1];
      base64Data = base64Data.slice(match[0].length);
    }
  }

  let buffer: Buffer;
  try {
    buffer = Buffer.from(base64Data, "base64");
  } catch {
    throw new ValidationError("参数错误：imageBase64 不是有效的 Base64 编码");
  }

  if (buffer.length === 0) {
    throw new ValidationError("参数错误：imageBase64 解码后为空");
  }

  if (buffer.length > 10 * 1024 * 1024) {
    throw new ValidationError("参数错误：图片体积超过 10MB 限制");
  }

  const ext = contentType.split("/")[1] || "jpg";
  const fileName = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}.${ext}`;
  const filePath = `openapi/${fileName}`;

  const { error: uploadError } = await supabaseAdmin.storage
    .from("traffic-images")
    .upload(filePath, buffer, {
      contentType,
      upsert: false,
    });

  if (uploadError) {
    console.error("[OpenAPI] Storage 上传失败:", uploadError);
    throw new Error("系统级故障：图片存储上传失败");
  }

  const { data: publicUrlData } = supabaseAdmin.storage
    .from("traffic-images")
    .getPublicUrl(filePath);

  return publicUrlData.publicUrl;
}

async function parsePayload(body: unknown): Promise<ParsedPayload> {
  if (!body || typeof body !== "object") {
    throw new ValidationError("参数错误：请求体必须为 JSON 对象");
  }

  const payload = body as Record<string, unknown>;

  const imageUrl = payload.imageUrl;
  const imageBase64 = payload.imageBase64;

  if (
    (typeof imageUrl !== "string" || imageUrl.trim().length === 0) &&
    (typeof imageBase64 !== "string" || imageBase64.trim().length === 0)
  ) {
    throw new ValidationError(
      "参数错误：请求体必须包含 imageUrl（公网图片地址）或 imageBase64（Base64编码图像）之一"
    );
  }

  let imageSource: string;
  let imageUrlForDb: string;

  if (typeof imageUrl === "string" && imageUrl.trim().length > 0) {
    const url = imageUrl.trim();
    // SSRF protection: only allow public HTTPS URLs
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        throw new ValidationError("参数错误：imageUrl 必须是 HTTP/HTTPS 协议");
      }
      if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1" || parsed.hostname.startsWith("192.168.") || parsed.hostname.startsWith("10.") || parsed.hostname.startsWith("172.")) {
        throw new ValidationError("参数错误：imageUrl 不允许指向内网地址");
      }
    } catch (err) {
      if (err instanceof ValidationError) throw err;
      throw new ValidationError("参数错误：imageUrl 不是有效的 URL");
    }
    imageSource = url;
    imageUrlForDb = url;
  } else {
    const publicUrl = await uploadBase64Image(imageBase64 as string);
    imageSource = publicUrl;
    imageUrlForDb = publicUrl;
  }

  let exif: ExifMeta | null = null;
  if (payload.exifMeta && typeof payload.exifMeta === "object") {
    const meta = payload.exifMeta as Record<string, unknown>;
    exif = {};
    if (typeof meta.dateTimeOriginal === "string") {
      exif.dateTimeOriginal = meta.dateTimeOriginal;
    }
    if (typeof meta.latitude === "number") {
      exif.latitude = meta.latitude;
    }
    if (typeof meta.longitude === "number") {
      exif.longitude = meta.longitude;
    }
    if (Object.keys(exif).length === 0) exif = null;
  }

  const location =
    typeof payload.location === "string" && payload.location.trim().length > 0
      ? payload.location.trim()
      : "未标注路口";

  const engineRaw = typeof payload.engine === "string" ? payload.engine : "pro";
  const engine = engineRaw === "turbo" ? "turbo" : "pro";

  return { imageSource, imageUrlForDb, exif, location, engine };
}

async function archiveDiagnostic(
  analysis: AnalysisResult,
  location: string,
  sourceApiKey: string,
  imageUrl: string,
  exif: ExifMeta | null,
  esgMetrics: ESGMetrics
): Promise<{ id: string; createdAt: string }> {
  const llmResult = analysis.diagnosis;
  const tokens = analysis.tokens;

  const { data, error } = await supabaseAdmin
    .from("traffic_diagnostics")
    .insert({
      image_url: imageUrl,
      location,
      root_cause: llmResult.rootCause,
      intervention_tactic: llmResult.intervention,
      confidence: llmResult.confidence,
      severity: llmResult.severity,
      estimated_clearance_time: llmResult.estimatedClearanceTime,
      secondary_risk: llmResult.secondaryRisk,
      resource_allocation: llmResult.resourceAllocation,
      bbox: llmResult.bbox,
      source_api_key: sourceApiKey,
      operator_name: "API_CLIENT",
      exif_datetime: exif?.dateTimeOriginal || null,
      exif_latitude: exif?.latitude || null,
      exif_longitude: exif?.longitude || null,
      raw_llm_response: llmResult as unknown as Record<string, unknown>,
      prompt_tokens: tokens.promptTokens,
      completion_tokens: tokens.completionTokens,
      total_tokens: tokens.totalTokens,
      est_carbon_emission: esgMetrics.estimatedCarbonKg,
      est_economic_loss: esgMetrics.estimatedSavingsYuan,
      engine_type: analysis.engineUsed,
    })
    .select("id, created_at")
    .single();

  if (error || !data) {
    console.error("[OpenAPI] 作战档案归档失败:", error);
    throw new Error("系统级故障：诊断决议归档失败");
  }

  return { id: data.id as string, createdAt: data.created_at as string };
}

function buildDiagnosisReport(
  llmResult: LLMDiagnosisResult,
  archive: { id: string; createdAt: string },
  location: string,
  esgMetrics: ESGMetrics
): DiagnosisReport {
  return {
    id: archive.id,
    timestamp: archive.createdAt,
    location,
    confidence: llmResult.confidence,
    severity: LLM_SEVERITY_MAP[llmResult.severity] ?? "congested",
    rootCause: [
      {
        id: "rc-001",
        description: llmResult.rootCause,
        category: "vehicle_violation",
        bbox: llmResult.bbox,
      },
    ],
    interventions: [
      {
        id: "int-001",
        tactic: llmResult.intervention,
        priority:
          llmResult.severity === "HIGH"
            ? "immediate"
            : llmResult.severity === "MEDIUM"
            ? "high"
            : "medium",
        estimatedImpact: `基于${llmResult.severity}级态势推演的即时干预`,
        estimatedClearanceTime: llmResult.estimatedClearanceTime,
        secondaryRisk: llmResult.secondaryRisk,
        resourceAllocation: llmResult.resourceAllocation,
      },
    ],
    esgMetrics,
  };
}

function buildSuccessResponse(
  req: NextRequest,
  report: DiagnosisReport,
  usage: { totalTokens: number; promptTokens: number; completionTokens: number },
  engineUsed: "turbo" | "pro"
) {
  return withCorsHeaders(
    req,
    NextResponse.json(
      {
        success: true,
        code: 200,
        data: {
          report,
          usage: {
            total_tokens: usage.totalTokens,
            prompt_tokens: usage.promptTokens,
            completion_tokens: usage.completionTokens,
          },
          engineUsed,
        },
      },
      { status: 200 }
    )
  );
}

function buildErrorResponse(req: NextRequest, httpStatus: number, msg: string) {
  return withCorsHeaders(
    req,
    NextResponse.json(
      {
        success: false,
        code: httpStatus,
        data: null,
        msg,
      },
      { status: httpStatus }
    )
  );
}

export async function POST(req: NextRequest) {
  try {
    const ipLimit = await checkIpLimit(req, visionIpLimiter);
    if (ipLimit) return ipLimit;

    let agency: { key: string; agency_name: string };
    try {
      agency = await authenticate(req);
      const keyHash2 = require("crypto").createHash("sha256").update(agency.key).digest("hex").slice(0, 8);
      console.info(
        `[OpenAPI] 机构接入 —— ${agency.agency_name} (${keyHash2}...)`
      );
    } catch (err) {
      if (err instanceof AuthError) {
        return buildErrorResponse(req, 401, err.message);
      }
      throw err;
    }

    const keyLimit = await checkApiKeyLimit(agency.key);
    if (keyLimit) return keyLimit;

    let payload: ParsedPayload;
    try {
      const rawBody = (await req.json()) as unknown;
      payload = await parsePayload(rawBody);
    } catch (err) {
      if (err instanceof ValidationError) {
        return buildErrorResponse(req, 400, err.message);
      }
      return buildErrorResponse(req, 400, "参数错误：请求体 JSON 解析失败");
    }

    let analysis: AnalysisResult;
    try {
      analysis = await analyzeTrafficImage(payload.imageSource, payload.exif, payload.engine);
    } catch (llmErr) {
      console.error("[OpenAPI] 模型推演失败:", llmErr);
      const detail =
        llmErr instanceof Error ? llmErr.message : "视觉大模型推理异常";

      if (detail.includes("[400]")) {
        return buildErrorResponse(req, 400, `输入数据无效：${detail}`);
      }
      if (detail.includes("[500]") || detail.includes("[502]") || detail.includes("[503]")) {
        return buildErrorResponse(req, 502, `上游模型服务故障：${detail}`);
      }
      return buildErrorResponse(req, 500, `模型推演失败：${detail}`);
    }

    const esgMetrics = estimateESGFromLLM(analysis.diagnosis.estimatedClearanceTime, 1, 15);

    let archive: { id: string; createdAt: string };
    try {
      archive = await archiveDiagnostic(
        analysis,
        payload.location,
        agency.key,
        payload.imageUrlForDb,
        payload.exif,
        esgMetrics
      );
    } catch (archiveErr) {
      console.error("[OpenAPI] 归档失败:", archiveErr);
      const detail =
        archiveErr instanceof Error
          ? archiveErr.message
          : "作战档案入库异常";
      return buildErrorResponse(req, 500, `系统级故障：${detail}`);
    }

    const report = buildDiagnosisReport(
      analysis.diagnosis,
      archive,
      payload.location,
      esgMetrics
    );
    return buildSuccessResponse(
      req,
      report,
      {
        totalTokens: analysis.tokens.totalTokens,
        promptTokens: analysis.tokens.promptTokens,
        completionTokens: analysis.tokens.completionTokens,
      },
      analysis.engineUsed
    );
  } catch (unexpected) {
    console.error("[OpenAPI] 未捕获异常:", unexpected);
    return buildErrorResponse(
      req,
      500,
      "系统级故障：情报解析中枢遭遇未预期异常"
    );
  }
}
