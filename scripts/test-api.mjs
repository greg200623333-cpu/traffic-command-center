#!/usr/bin/env node

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.join(__dirname, "..");

const BASE_URL = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
const TEST_IMAGE_PATH = process.argv[3] || path.join(PROJECT_ROOT, "scripts", "test-image.jpg");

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

function ensureTestImage() {
  if (fs.existsSync(TEST_IMAGE_PATH)) {
    log("INFO", `使用现有测试图片: ${TEST_IMAGE_PATH}`, "cyan");
    return;
  }

  const minimalJpegBase64 =
    "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCf/9k=";

  fs.mkdirSync(path.dirname(TEST_IMAGE_PATH), { recursive: true });
  fs.writeFileSync(TEST_IMAGE_PATH, Buffer.from(minimalJpegBase64, "base64"));
  log("INFO", `已生成最小测试图片: ${TEST_IMAGE_PATH}`, "cyan");
}

async function request(label, url, options = {}) {
  const start = performance.now();
  try {
    const res = await fetch(url, options);
    const duration = (performance.now() - start).toFixed(0);
    const body = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, duration, body, error: null };
  } catch (err) {
    const duration = (performance.now() - start).toFixed(0);
    return { ok: false, status: 0, duration, body: null, error: err.message };
  }
}

async function testVisionAnalyze() {
  log("TEST", "POST /api/vision-analyze", "cyan");

  const imageBuffer = fs.readFileSync(TEST_IMAGE_PATH);
  const form = new FormData();
  const blob = new Blob([imageBuffer], { type: "image/jpeg" });
  form.append("image", blob, "test-image.jpg");
  form.append("location", "测试路口·API脚本");

  const result = await request(
    "vision-analyze",
    `${BASE_URL}/api/vision-analyze`,
    { method: "POST", body: form }
  );

  if (!result.ok) {
    log("FAIL", `${result.status} ${result.error || result.body?.error || "未知错误"} (${result.duration}ms)`, "red");
    if (result.body?.detail) {
      console.log(`         Detail: ${result.body.detail}`);
    }
    return null;
  }

  const report = result.body.report;
  log("PASS", `诊断成功 [${result.duration}ms] ID=${report?.id}`, "green");
  log("DATA", `置信度: ${report?.confidence}% | 态势: ${report?.severity} | 位置: ${report?.location}`, "yellow");

  return report;
}

async function testDispatchPost(report) {
  log("TEST", "POST /api/dispatch", "cyan");

  const tactic = report?.interventions?.[0]?.tactic || "未指定战术";
  const result = await request("dispatch-post", `${BASE_URL}/api/dispatch`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      diagnostic_id: report.id,
      tactic_selected: tactic,
    }),
  });

  if (!result.ok) {
    log("FAIL", `${result.status} ${result.body?.error || result.error} (${result.duration}ms)`, "red");
    return null;
  }

  const order = result.body.order;
  log("PASS", `工单创建成功 [${result.duration}ms] ID=${order?.id}`, "green");
  log("DATA", `状态: ${order?.status} | 战术: ${order?.tactic_selected}`, "yellow");

  return order;
}

async function testDispatchPatch(order) {
  log("TEST", "PATCH /api/dispatch", "cyan");

  const statuses = ["EN_ROUTE", "RESOLVED"];
  let currentOrder = order;

  for (const status of statuses) {
    const result = await request("dispatch-patch", `${BASE_URL}/api/dispatch`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: currentOrder.id, status }),
    });

    if (!result.ok) {
      log("FAIL", `${result.status} ${result.body?.error || result.error} (${result.duration}ms)`, "red");
      return null;
    }

    currentOrder = result.body.order;
    log("PASS", `状态流转成功 [${result.duration}ms] → ${currentOrder.status}`, "green");
  }

  return currentOrder;
}

async function main() {
  console.log(
    `\n${C.bold}${C.cyan}╔══════════════════════════════════════════════════════════════╗\n║      数脉交管 · API 黑盒测试脚本 (Demo 模式 · 比赛专用)       ║\n╚══════════════════════════════════════════════════════════════╝${C.reset}\n`
  );
  console.log(`${C.dim}Target Base URL: ${BASE_URL}${C.reset}\n`);

  ensureTestImage();

  const report = await testVisionAnalyze();
  if (!report) {
    console.log(`\n${C.yellow}⚠  vision-analyze 失败，跳过后续 dispatch 测试${C.reset}`);
    console.log(`   可能原因: 未配置 ZHIPU_API_KEY 或 LLM 服务不可用\n`);
    process.exit(1);
  }

  const order = await testDispatchPost(report);
  if (!order) {
    console.log(`\n${C.yellow}⚠  dispatch POST 失败，跳过后续状态流转测试${C.reset}\n`);
    process.exit(1);
  }

  const finalOrder = await testDispatchPatch(order);
  if (!finalOrder) {
    console.log(`\n${C.yellow}⚠  dispatch PATCH 状态流转失败${C.reset}\n`);
    process.exit(1);
  }

  console.log(
    `\n${C.bold}${C.green}✓ 全部测试通过${C.reset}  诊断 → 工单创建 → EN_ROUTE → RESOLVED 闭环完成\n`
  );
}

main().catch((err) => {
  console.error(`${C.red}脚本异常退出:${C.reset}`, err);
  process.exit(1);
});
