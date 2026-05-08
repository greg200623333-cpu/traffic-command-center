import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "./supabaseAdmin";
import { checkIpLimit, checkApiKeyLimit } from "./rate-limiter";

export interface GuardResult {
  authenticated: boolean;
  apiKey?: string;
  errorResponse?: NextResponse;
}

export async function guardApi(req: NextRequest, opts?: { requireApiKey?: boolean }): Promise<GuardResult> {
  // 1. IP rate limiter
  const ipLimit = await checkIpLimit(req);
  if (ipLimit) return { authenticated: false, errorResponse: ipLimit };

  // 2. Authentication: Bearer token or session cookie
  const authHeader = req.headers.get("authorization");
  let authOk = false;
  let apiKey: string | undefined;

  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    const { data, error } = await supabaseAdmin.from("api_keys").select("key").eq("key", token).eq("status", "active").single();
    authOk = !!data && !error;
    if (authOk) apiKey = token;
  }

  if (!opts?.requireApiKey && !authOk) {
    // Cookie-based auth with CSRF token validation
    const cookie = req.cookies.get("shumai_operator_name");
    if (cookie?.value) {
      if (req.method === "GET") {
        authOk = true;
      } else {
        const csrfHeader = req.headers.get("x-shumai-csrf");
        const csrfCookie = req.cookies.get("shumai_csrf")?.value;
        authOk = !!(csrfHeader && csrfCookie && csrfHeader === csrfCookie);
      }
    }
  }

  if (!authOk) {
    return { authenticated: false, errorResponse: NextResponse.json({ success: false, msg: "Unauthorized" }, { status: 401 }) };
  }

  // 3. Per-API-key rate limiting (applies to Bearer auth only)
  if (apiKey) {
    const keyLimit = await checkApiKeyLimit(apiKey);
    if (keyLimit) return { authenticated: false, errorResponse: keyLimit };
  }

  return { authenticated: true, apiKey };
}
