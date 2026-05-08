import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: { id: "diag-1", created_at: "2024-01-01T00:00:00Z" }, error: null }),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    })),
    storage: {
      from: vi.fn(() => ({
        upload: vi.fn().mockResolvedValue({ error: null }),
        getPublicUrl: vi.fn().mockReturnValue({ data: { publicUrl: "https://example.com/img.jpg" } }),
      })),
    },
  },
}));

vi.mock("@/lib/rate-limiter", () => ({
  checkIpLimit: vi.fn().mockResolvedValue(null),
  checkApiKeyLimit: vi.fn().mockResolvedValue(null),
  visionIpLimiter: {},
}));

vi.mock("@/lib/llm-service", () => ({
  analyzeTrafficImage: vi.fn().mockResolvedValue({
    diagnosis: {
      rootCause: "违停车辆",
      intervention: "驱离",
      confidence: 95,
      severity: "HIGH",
      estimatedClearanceTime: "10 mins",
      secondaryRisk: "溢出",
      resourceAllocation: ["铁骑 x1"],
      bbox: [0.1, 0.1, 0.2, 0.2],
    },
    tokens: { promptTokens: 100, completionTokens: 50, totalTokens: 150 },
  }),
}));

import { OPTIONS, POST } from "@/app/api/v1/diagnose/route";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

describe("/api/v1/diagnose", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("OPTIONS returns CORS headers", async () => {
    const req = new NextRequest("http://localhost/api/v1/diagnose", {
      method: "OPTIONS",
      headers: { Origin: "http://localhost:3000" },
    });
    const res = await OPTIONS(req);
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Methods")).toContain("POST");
  });

  it("POST returns 401 when Authorization header is missing", async () => {
    const req = new Request("http://localhost:3000/api/v1/diagnose", {
      method: "POST",
      body: JSON.stringify({ imageUrl: "https://example.com/img.jpg" }),
    });
    const res = await POST(req as any);
    const json = await res.json();

    expect(res.status).toBe(401);
    expect(json.success).toBe(false);
    expect(json.msg).toContain("鉴权失败");
  });

  it("POST returns 401 when API key does not exist", async () => {
    const singleMock = vi.fn().mockResolvedValue({ data: null, error: new Error("not found") });
    const eqMock = vi.fn().mockReturnValue({ single: singleMock });
    const selectMock = vi.fn().mockReturnValue({ eq: eqMock });
    const fromMock = vi.fn().mockReturnValue({ select: selectMock });
    (supabaseAdmin.from as any) = fromMock;

    const req = new Request("http://localhost:3000/api/v1/diagnose", {
      method: "POST",
      headers: { Authorization: "Bearer sk-shumai-invalid" },
      body: JSON.stringify({ imageUrl: "https://example.com/img.jpg" }),
    });
    const res = await POST(req as any);
    const json = await res.json();

    expect(res.status).toBe(401);
    expect(json.success).toBe(false);
  });

  it("POST returns structured report on success", async () => {
    const keySingle = vi.fn().mockResolvedValue({
      data: { id: "key-1", key: "sk-shumai-valid", agency_name: "Test", status: "active" },
      error: null,
    });
    const archiveSingle = vi.fn().mockResolvedValue({
      data: { id: "diag-1", created_at: "2024-01-01T00:00:00Z" },
      error: null,
    });
    const fromMock = vi.fn((table: string) => {
      if (table === "api_keys") {
        return {
          select: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ single: keySingle }) }),
        };
      }
      return {
        insert: vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ single: archiveSingle }) }),
      };
    });
    (supabaseAdmin.from as any) = fromMock;

    const req = new Request("http://localhost:3000/api/v1/diagnose", {
      method: "POST",
      headers: { Authorization: "Bearer sk-shumai-valid", "Content-Type": "application/json" },
      body: JSON.stringify({ imageUrl: "https://example.com/img.jpg", location: "测试路口" }),
    });
    const res = await POST(req as any);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.code).toBe(200);
    expect(json.data.report).toBeDefined();
    expect(json.data.usage).toBeDefined();
  });
});
