import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    from: vi.fn(),
  },
}));

import { POST } from "@/app/api/auth/register/route";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

describe("/api/auth/register", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 400 when fields are missing", async () => {
    const req = new Request("http://localhost:3000/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username: "", password: "" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.success).toBe(false);
    expect(json.msg).toContain("不能为空");
  });

  it("returns 400 when password is too short", async () => {
    const req = new Request("http://localhost:3000/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username: "test", password: "123", confirmPassword: "123" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.msg).toContain("至少 6 位");
  });

  it("returns 400 when passwords do not match", async () => {
    const req = new Request("http://localhost:3000/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username: "test", password: "123456", confirmPassword: "654321" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.msg).toContain("不一致");
  });

  it("returns 409 when username already exists", async () => {
    const maybeSingleMock = vi.fn().mockResolvedValue({ data: { id: "1" }, error: null });
    const eqMock = vi.fn().mockReturnValue({ maybeSingle: maybeSingleMock });
    const selectMock = vi.fn().mockReturnValue({ eq: eqMock });
    const fromMock = vi.fn().mockReturnValue({ select: selectMock });
    (supabaseAdmin.from as any) = fromMock;

    const req = new Request("http://localhost:3000/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username: "existing", password: "123456", confirmPassword: "123456" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.msg).toContain("已存在");
  });

  it("returns 200 and sets cookie on successful registration", async () => {
    const maybeSingleMock = vi.fn().mockResolvedValue({ data: null, error: null });
    const eqMock = vi.fn().mockReturnValue({ maybeSingle: maybeSingleMock });
    const selectMock = vi.fn().mockReturnValue({ eq: eqMock });
    const insertSelectSingle = vi.fn().mockResolvedValue({
      data: { id: "new-1", username: "zhang", operator_name: "张警官", role: "operator" },
      error: null,
    });
    const insertMock = vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ single: insertSelectSingle }) });

    const fromMock = vi.fn((table: string) => {
      if (table === "users") {
        return {
          select: vi.fn().mockReturnValue({ eq: eqMock }),
          insert: insertMock,
        };
      }
      return { select: vi.fn() };
    });
    (supabaseAdmin.from as any) = fromMock;

    const req = new Request("http://localhost:3000/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username: "zhang", password: "123456", confirmPassword: "123456", operator_name: "张警官" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.user.username).toBe("zhang");

    const setCookie = res.headers.getSetCookie?.() || [];
    const sessionCookie = setCookie.find((c: string) => c.includes("shumai_session="));
    expect(sessionCookie).toBeDefined();
  });
});
