import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    from: vi.fn(() => ({
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi.fn().mockReturnThis(),
    })),
  },
}));

vi.mock("@/lib/rate-limiter", () => ({
  checkIpLimit: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/lib/auth", () => ({
  getSession: vi.fn().mockResolvedValue({
    sub: "user-1",
    username: "zhang",
    operatorName: "张警官",
    role: "operator",
  }),
}));

import { POST, PATCH } from "@/app/api/dispatch/route";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

describe("/api/dispatch", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("POST creates a dispatch order", async () => {
    const mockOrder = {
      id: "disp-1",
      diagnostic_id: "diag-1",
      tactic_selected: "铁骑驱离",
      status: "DISPATCHED",
      created_at: "2024-01-01T00:00:00Z",
      updated_at: "2024-01-01T00:00:00Z",
    };

    const singleMock = vi.fn().mockResolvedValue({ data: mockOrder, error: null });
    const selectMock = vi.fn().mockReturnValue({ single: singleMock });
    const insertMock = vi.fn().mockReturnValue({ select: selectMock });
    const fromMock = vi.fn().mockReturnValue({ insert: insertMock });
    (supabaseAdmin.from as any) = fromMock;

    const req = new Request("http://localhost:3000/api/dispatch", {
      method: "POST",
      body: JSON.stringify({ diagnostic_id: "diag-1", tactic_selected: "铁骑驱离" }),
    });
    const res = await POST(req as any);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.order).toEqual(mockOrder);
    expect(fromMock).toHaveBeenCalledWith("dispatch_orders");
  });

  it("POST returns 400 when params are missing", async () => {
    const req = new Request("http://localhost:3000/api/dispatch", {
      method: "POST",
      body: JSON.stringify({}),
    });
    const res = await POST(req as any);

    expect(res.status).toBe(400);
  });

  it("PATCH updates order status", async () => {
    const mockOrder = {
      id: "disp-1",
      diagnostic_id: "diag-1",
      tactic_selected: "铁骑驱离",
      status: "RESOLVED",
      created_at: "2024-01-01T00:00:00Z",
      updated_at: "2024-01-01T01:00:00Z",
    };

    const singleMock = vi.fn().mockResolvedValue({ data: mockOrder, error: null });
    const selectMock = vi.fn().mockReturnValue({ single: singleMock });
    const eqMock = vi.fn().mockReturnValue({ select: selectMock });
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock });
    const fromMock = vi.fn().mockReturnValue({ update: updateMock });
    (supabaseAdmin.from as any) = fromMock;

    const req = new Request("http://localhost:3000/api/dispatch", {
      method: "PATCH",
      body: JSON.stringify({ id: "disp-1", status: "RESOLVED" }),
    });
    const res = await PATCH(req as any);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.order.status).toBe("RESOLVED");
  });

  it("PATCH returns 400 when params are missing", async () => {
    const req = new Request("http://localhost:3000/api/dispatch", {
      method: "PATCH",
      body: JSON.stringify({}),
    });
    const res = await PATCH(req as any);

    expect(res.status).toBe(400);
  });
});
