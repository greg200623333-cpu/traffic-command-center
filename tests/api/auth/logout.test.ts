import { describe, it, expect } from "vitest";
import { POST } from "@/app/api/auth/demo-logout/route";

describe("/api/auth/demo-logout", () => {
  it("clears auth cookies", async () => {
    const res = await POST();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);

    const setCookie = res.headers.getSetCookie?.() || [];
    const sessionCookie = setCookie.find((c: string) => c.includes("shumai_session="));
    expect(sessionCookie).toBeDefined();
    expect(sessionCookie).toContain("Max-Age=0");
  });
});
