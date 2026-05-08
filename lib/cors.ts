import { NextRequest, NextResponse } from "next/server";

const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || "").split(",").filter(Boolean);

function getAllowedOrigin(req: NextRequest): string {
  const origin = req.headers.get("origin");
  if (!origin) return "";
  if (ALLOWED_ORIGINS.length === 0) {
    return process.env.NODE_ENV === "development" ? origin : "";
  }
  return ALLOWED_ORIGINS.includes(origin) ? origin : "";
}

export function corsHeaders(req: NextRequest): Record<string, string> {
  const origin = getAllowedOrigin(req);
  if (!origin) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Vary": "Origin",
  };
}

export function withCors(req: NextRequest, res: NextResponse): NextResponse {
  const headers = corsHeaders(req);
  for (const [k, v] of Object.entries(headers)) {
    res.headers.set(k, v);
  }
  return res;
}

export function corsOptionsResponse(req: NextRequest): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders(req),
  });
}