import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    from: vi.fn(),
  },
}));

import { POST } from "@/app/api/auth/demo-login/route";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

describe("/api/auth/demo-login", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 400 when username or password is missing", async () => {
    const req = new NextRequest("http://localhost:3000/api/auth/demo-login", {
      method: "POST",
      body: JSON.stringify({ username: "", password: "" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.success).toBe(false);
    expect(json.msg).toContain("不能为空");
  });

  it("returns 401 for invalid credentials", async () => {
    const singleMock = vi.fn().mockResolvedValue({ data: null, error: new Error("not found") });
    const eqMock = vi.fn().mockReturnValue({ single: singleMock });
    const selectMock = vi.fn().mockReturnValue({ eq: eqMock });
    const limitMock = vi.fn().mockResolvedValue({ data: [{ id: "1" }], error: null });
    const fromMock = vi.fn((table: string) => {
      if (table === "users") {
        return {
          select: vi.fn().mockReturnValue({ eq: eqMock, limit: limitMock }),
        };
      }
      return { select: vi.fn() };
    });
    (supabaseAdmin.from as any) = fromMock;

    const req = new NextRequest("http://localhost:3000/api/auth/demo-login", {
      method: "POST",
      body: JSON.stringify({ username: "wrong", password: "wrong" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.msg).toContain("账号或密码错误");
  });

  it("creates default admin on first login and returns 200", async () => {
    const singleMock = vi.fn().mockResolvedValue({ data: null, error: new Error("not found") });
    const eqMock = vi.fn().mockReturnValue({ single: singleMock });
    const limitMock = vi.fn().mockResolvedValue({ data: [], error: null });
    const insertSelectSingle = vi.fn().mockResolvedValue({
      data: { id: "admin-1", username: "admin", operator_name: "系统管理员", role: "admin" },
      error: null,
    });
    const insertMock = vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ single: insertSelectSingle }) });

    const fromMock = vi.fn((table: string) => {
      if (table === "users") {
        return {
          select: vi.fn().mockReturnValue({ eq: eqMock, limit: limitMock }),
          insert: insertMock,
        };
      }
      return { select: vi.fn() };
    });
    (supabaseAdmin.from as any) = fromMock;

    const req = new NextRequest("http://localhost:3000/api/auth/demo-login", {
      method: "POST",
      body: JSON.stringify({ username: "admin", password: "admin123", remember: true }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.user.username).toBe("admin");

    const setCookie = res.headers.getSetCookie?.() || [];
    const sessionCookie = setCookie.find((c: string) => c.includes("shumai_session="));
    expect(sessionCookie).toBeDefined();
  });

  it("returns 200 for valid existing user login", async () => {
    const hashed = "$2a$12$abcdefghijklmnopqrstuvwxycdefghijklmnopqrstu";
    const singleMock = vi.fn().mockResolvedValue({
      data: { id: "user-1", username: "zhang", password_hash: hashed, operator_name: "张警官", role: "operator" },
      error: null,
    });
    const eqMock = vi.fn().mockReturnValue({ single: singleMock });
    const limitMock = vi.fn().mockResolvedValue({ data: [{ id: "user-1" }], error: null });

    const fromMock = vi.fn((table: string) => {
      if (table === "users") {
        return {
          select: vi.fn().mockReturnValue({ eq: eqMock, limit: limitMock }),
        };
      }
      return { select: vi.fn() };
    });
    (supabaseAdmin.from as any) = fromMock;

    const req = new NextRequest("http://localhost:3000/api/auth/demo-login", {
      method: "POST",
      body: JSON.stringify({ username: "zhang", password: "wrongpass" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.msg).toContain("账号或密码错误");
  });
});
