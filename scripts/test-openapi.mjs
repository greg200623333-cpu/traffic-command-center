#!/usr/bin/env node

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.join(__dirname, "..");

const API_KEY = process.argv[2];
const BASE_URL = (process.argv[3] || "http://localhost:3000").replace(/\/$/, "");
const TEST_IMAGE_PATH = process.argv[4] || path.join(PROJECT_ROOT, "scripts", "test-image.jpg");

const C = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m",
  dim: "\x1b[2m",
  bold: "\x1b[1m",
};

function log(label, message, color = "reset") {
  const ts = new Date().toLocaleTimeString("zh-CN", { hour12: false });
  console.log(`${C.dim}[${ts}]${C.reset} ${C[color]}[${label}]${C.reset} ${message}`);
}

function section(title) {
  console.log(`\n${C.bold}${C.cyan}━━ ${title} ━━${C.reset}`);
}

function ensureTestImage() {
  if (fs.existsSync(TEST_IMAGE_PATH)) return;

  const minimalJpegBase64 =
    "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCf/9k=";

  fs.mkdirSync(path.dirname(TEST_IMAGE_PATH), { recursive: true });
  fs.writeFileSync(TEST_IMAGE_PATH, Buffer.from(minimalJpegBase64, "base64"));
  log("INFO", `已生成最小测试图片: ${TEST_IMAGE_PATH}`, "cyan");
}

function encodeImageToBase64(filePath) {
  const buffer = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const mimeType = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
  const base64 = buffer.toString("base64");
  return `data:${mimeType};base64,${base64}`;
}

async function main() {
  console.log(
    `\n${C.bold}${C.cyan}╔══════════════════════════════════════════════════════════════╗\n║     数脉交管 · OpenAPI 外部调用模拟 (第三方系统视角)          ║\n╚══════════════════════════════════════════════════════════════╝${C.reset}\n`
  );

  if (!API_KEY) {
    console.log(`${C.red}错误：缺少 API Key${C.reset}`);
    console.log(`用法: node scripts/test-openapi.mjs <API_KEY> [BASE_URL] [IMAGE_PATH]\n`);
    console.log(`示例:`);
    console.log(`  node scripts/test-openapi.mjs sk-shumai-vssgdgjTrqTkZ0eVrK3wyjw2uOqqV1v3`);
    console.log(`  node scripts/test-openapi.mjs sk-shumai-xxx https://你的域名.com\n`);
    process.exit(1);
  }

  console.log(`${C.dim}Target Base URL : ${BASE_URL}${C.reset}`);
  console.log(`${C.dim}API Key         : ${API_KEY.slice(0, 12)}...${C.reset}`);
  console.log(`${C.dim}Test Image      : ${TEST_IMAGE_PATH}${C.reset}\n`);

  ensureTestImage();

  const imageBase64 = encodeImageToBase64(TEST_IMAGE_PATH);
  const requestBody = {
    imageBase64,
    location: "外部系统·模拟路口",
    exifMeta: {
      dateTimeOriginal: new Date().toISOString(),
      latitude: 39.9042,
      longitude: 116.4074,
    },
  };

  section("Request 请求详情");
  console.log(`${C.dim}POST ${BASE_URL}/api/v1/diagnose${C.reset}`);
  console.log(`${C.dim}Content-Type: application/json${C.reset}`);
  console.log(`${C.dim}Authorization: Bearer ${API_KEY.slice(0, 16)}...${C.reset}`);
  console.log(`${C.dim}Body imageBase64: ${(imageBase64.length / 1024).toFixed(1)} KB${C.reset}`);

  section("Response 响应详情");
  const start = performance.now();

  try {
    const res = await fetch(`${BASE_URL}/api/v1/diagnose`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${API_KEY}`,
      },
      body: JSON.stringify(requestBody),
    });

    const duration = (performance.now() - start).toFixed(0);
    const body = await res.json().catch(() => ({}));

    console.log(`${C.dim}Status : ${res.status} ${res.statusText}${C.reset}`);
    console.log(`${C.dim}Time   : ${duration}ms${C.reset}`);
    console.log(`${C.dim}CORS   : ${res.headers.get("access-control-allow-origin") || "N/A"}${C.reset}`);

    if (!res.ok || !body.success) {
      log("FAIL", `${body.code || res.status} — ${body.msg || "未知错误"}`, "red");
      console.log(`\n${C.dim}完整响应体:${C.reset}`);
      console.log(JSON.stringify(body, null, 2));
      process.exit(1);
    }

    const report = body.data?.report;
    const usage = body.data?.usage;

    log("PASS", `OpenAPI 调用成功 [${duration}ms]`, "green");

    section("诊断决议");
    console.log(`诊断 ID       : ${report?.id}`);
    console.log(`路口位置      : ${report?.location}`);
    console.log(`置信度        : ${report?.confidence}%`);
    console.log(`态势等级      : ${report?.severity}`);
    console.log(`根因描述      : ${report?.rootCause?.[0]?.description}`);
    console.log(`干预策略      : ${report?.interventions?.[0]?.tactic}`);
    console.log(`预计疏导耗时  : ${report?.interventions?.[0]?.estimatedClearanceTime}`);
    console.log(`次生风险      : ${report?.interventions?.[0]?.secondaryRisk || "无"}`);

    section("ESG 效能推演");
    const esg = report?.esgMetrics;
    if (esg) {
      console.log(`受影响车辆    : ${esg.affectedVehicles} 辆`);
      console.log(`延误时长      : ${esg.delayMinutes} 分钟`);
      console.log(`无效碳排      : ${esg.estimatedCarbonKg} kg`);
      console.log(`经济挽回      : ¥${esg.estimatedSavingsYuan?.toLocaleString()}`);
    }

    section("Token 用量");
    console.log(`Prompt Tokens     : ${usage?.prompt_tokens}`);
    console.log(`Completion Tokens : ${usage?.completion_tokens}`);
    console.log(`Total Tokens      : ${usage?.total_tokens}`);

    console.log(
      `\n${C.bold}${C.green}✓ 外部系统调用链路验证通过${C.reset}\n`
    );
  } catch (err) {
    const duration = (performance.now() - start).toFixed(0);
    log("FAIL", `请求异常 [${duration}ms]: ${err.message}`, "red");
    console.log(`\n${C.yellow}可能原因:${C.reset}`);
    console.log(`  1. 目标服务器未启动 (${BASE_URL})`);
    console.log(`  2. 网络不可达或 CORS 被拦截`);
    console.log(`  3. DNS/防火墙限制\n`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(`${C.red}脚本异常退出:${C.reset}`, err);
  process.exit(1);
});
