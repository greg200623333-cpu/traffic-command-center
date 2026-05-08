import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { analyzeTrafficImage, AnalysisResult, LLMDiagnosisResult } from "@/lib/llm-service";
import { DiagnosisReport, ExifMeta, LLM_SEVERITY_MAP } from "@/lib/types";
import { checkIpLimit, visionIpLimiter } from "@/lib/rate-limiter";
import { estimateESGFromLLM } from "@/lib/esg-calculator";

export async function POST(request: NextRequest) {
  let uploadedFilePath: string | null = null;

  try {
    const ipLimit = await checkIpLimit(request, visionIpLimiter);
    if (ipLimit) return ipLimit;

    const formData = await request.formData();
    const file = formData.get("image") as File | null;
    const location = (formData.get("location") as string) || "未标注路口";
    const exifRaw = formData.get("exif") as string | null;
    const engineRaw = (formData.get("engine") as string) || "pro";
    const engine = engineRaw === "turbo" ? "turbo" : "pro";

    let exif: ExifMeta | null = null;
    if (exifRaw) {
      try {
        exif = JSON.parse(exifRaw) as ExifMeta;
      } catch (err) { console.error("[VisionAnalyze] EXIF 解析失败:", err); }
    }

    if (!file || !file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "非法情报格式：请上传有效的实景图片（JPG/PNG/WEBP）" },
        { status: 400 }
      );
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: "情报图体积超限：单张不得超过 10MB" },
        { status: 413 }
      );
    }

    const { data: existingBucket } = await supabaseAdmin.storage.getBucket("traffic-images");
    if (!existingBucket) {
      const { error: createBucketError } = await supabaseAdmin.storage.createBucket("traffic-images", {
        public: true,
        fileSizeLimit: 10 * 1024 * 1024,
        allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
      });
      if (createBucketError) {
        console.error("创建 Storage Bucket 失败:", createBucketError);
        return NextResponse.json(
          { error: "情报图存储失败：无法初始化存储空间" },
          { status: 500 }
        );
      }
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const fileExt = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const safeExt = ["jpg", "jpeg", "png", "webp"].includes(fileExt)
      ? fileExt
      : "jpg";
    const fileName = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}.${safeExt}`;
    const filePath = `diagnostics/${fileName}`;

    const { error: uploadError } = await supabaseAdmin.storage
      .from("traffic-images")
      .upload(filePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      console.error("Supabase Storage 上传失败:", uploadError);
      return NextResponse.json(
        { error: "情报图存储失败：无法写入 Supabase Storage" },
        { status: 500 }
      );
    }

    uploadedFilePath = filePath;

    const { data: publicUrlData } = supabaseAdmin.storage
      .from("traffic-images")
      .getPublicUrl(filePath);

    const imagePublicUrl = publicUrlData.publicUrl;

    const analysis: AnalysisResult = await analyzeTrafficImage(imagePublicUrl, exif, engine);

    const llmResult = analysis.diagnosis;
    const tokens = analysis.tokens;

    const esg = estimateESGFromLLM(llmResult.estimatedClearanceTime, 1, 15);

    const operatorName = request.cookies.get("shumai_operator_name")?.value || null;

    const { data: dbRecord, error: dbError } = await supabaseAdmin
      .from("traffic_diagnostics")
      .insert({
        image_url: imagePublicUrl,
        location,
        root_cause: llmResult.rootCause,
        intervention_tactic: llmResult.intervention,
        confidence: llmResult.confidence,
        severity: llmResult.severity,
        estimated_clearance_time: llmResult.estimatedClearanceTime,
        secondary_risk: llmResult.secondaryRisk,
        resource_allocation: llmResult.resourceAllocation,
        bbox: llmResult.bbox,
        exif_datetime: exif?.dateTimeOriginal || null,
        exif_latitude: exif?.latitude || null,
        exif_longitude: exif?.longitude || null,
        raw_llm_response: llmResult as unknown as Record<string, unknown>,
        prompt_tokens: tokens.promptTokens,
        completion_tokens: tokens.completionTokens,
        total_tokens: tokens.totalTokens,
        operator_name: operatorName,
        est_carbon_emission: esg.estimatedCarbonKg,
        est_economic_loss: esg.estimatedSavingsYuan,
        engine_type: analysis.engineUsed,
      })
      .select("id, created_at")
      .single();

    if (dbError) {
      console.error("数据库写入失败:", dbError);
      throw new Error(`数据库写入失败: ${dbError.message}`);
    }

    const report: DiagnosisReport = {
      id: dbRecord?.id ?? `diag-${Date.now()}`,
      timestamp: dbRecord?.created_at ?? new Date().toISOString(),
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
    };

    return NextResponse.json({ success: true, report, engineUsed: analysis.engineUsed }, { status: 200 });
  } catch (err) {
    if (uploadedFilePath) {
      try {
        const { error: removeError } = await supabaseAdmin.storage
          .from("traffic-images")
          .remove([uploadedFilePath]);
        if (removeError) {
          console.error("孤儿图片清理失败:", removeError);
        } else {
          console.log("[Demo Mode] 孤儿图片已静默清理:", uploadedFilePath);
        }
      } catch (cleanupErr) {
        console.error("孤儿图片清理异常:", cleanupErr);
      }
    }

    console.error("情报解析中枢未捕获异常:", err);

    const errMsg = err instanceof Error ? err.message : String(err);

    const isZhipu4xx = errMsg.includes("[400]");
    const isZhipu5xx =
      errMsg.includes("[500]") ||
      errMsg.includes("[502]") ||
      errMsg.includes("[503]");
    const isLLMError =
      err instanceof Error &&
      (errMsg.includes("智谱") ||
        errMsg.includes("视觉大模型") ||
        errMsg.includes("LLM") ||
        isZhipu4xx ||
        isZhipu5xx);

    let status: number;
    let error: string;

    if (isZhipu4xx) {
      status = 400;
      error = `输入数据无效：${errMsg}`;
    } else if (isZhipu5xx) {
      status = 502;
      error = `上游模型服务故障：${errMsg}`;
    } else if (isLLMError) {
      status = 502;
      error = "态势解析失败：视觉大模型推理异常";
    } else {
      status = 500;
      error = "系统级故障：情报解析中枢遭遇未预期异常";
    }

    return NextResponse.json(
      { error, detail: errMsg },
      { status }
    );
  }
}
