import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockReturnThis(),
    })),
  },
}));

vi.mock("@/lib/rate-limiter", () => ({
  checkIpLimit: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/lib/auth", () => ({
  getSession: vi.fn().mockResolvedValue({ user: { id: "test-user-id" } }),
}));

import { GET, POST, DELETE } from "@/app/api/console/keys/route";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

describe("/api/console/keys", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET returns list of keys", async () => {
    const mockData = [
      { id: "1", key: "sk-shumai-abc", agency_name: "Test", status: "active", created_at: "2024-01-01" },
    ];

    const orderMock = vi.fn().mockResolvedValue({ data: mockData, error: null });
    const selectMock = vi.fn().mockReturnValue({ order: orderMock });
    const fromMock = vi.fn().mockReturnValue({ select: selectMock });
    (supabaseAdmin.from as any) = fromMock;

    const req = new Request("http://localhost:3000/api/console/keys");
    const res = await GET(req as any);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.keys).toEqual(mockData);
    expect(fromMock).toHaveBeenCalledWith("api_keys");
  });

  it("GET returns empty array on error", async () => {
    const orderMock = vi.fn().mockResolvedValue({ data: null, error: new Error("DB error") });
    const selectMock = vi.fn().mockReturnValue({ order: orderMock });
    const fromMock = vi.fn().mockReturnValue({ select: selectMock });
    (supabaseAdmin.from as any) = fromMock;

    const req = new Request("http://localhost:3000/api/console/keys");
    const res = await GET(req as any);

    expect(res.status).toBe(500);
  });

  it("POST generates a new key", async () => {
    const mockRecord = {
      id: "2",
      key: "sk-shumai-generated",
      agency_name: "交警支队",
      status: "active",
      created_at: "2024-01-02",
    };

    const singleMock = vi.fn().mockResolvedValue({ data: mockRecord, error: null });
    const insertMock = vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ single: singleMock }) });
    const fromMock = vi.fn().mockReturnValue({ insert: insertMock });
    (supabaseAdmin.from as any) = fromMock;

    const req = new Request("http://localhost:3000/api/console/keys", {
      method: "POST",
      body: JSON.stringify({ agency_name: "交警支队" }),
    });
    const res = await POST(req as any);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.key).toEqual(mockRecord);
    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({ agency_name: "交警支队", status: "active" })
    );
    expect(json.key.key).toMatch(/^sk-shumai-/);
  });

  it("DELETE revokes a key", async () => {
    const eqMock = vi.fn().mockResolvedValue({ error: null });
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock });
    const fromMock = vi.fn().mockReturnValue({ update: updateMock });
    (supabaseAdmin.from as any) = fromMock;

    const req = new Request("http://localhost:3000/api/console/keys?key=sk-shumai-abc", {
      method: "DELETE",
    });
    const res = await DELETE(req as any);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(updateMock).toHaveBeenCalledWith({ status: "revoked" });
  });

  it("DELETE returns 400 when key param is missing", async () => {
    const req = new Request("http://localhost:3000/api/console/keys", {
      method: "DELETE",
    });
    const res = await DELETE(req as any);

    expect(res.status).toBe(400);
  });
});
