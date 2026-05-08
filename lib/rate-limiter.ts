import { NextRequest, NextResponse } from "next/server";
import { RateLimiterMemory } from "rate-limiter-flexible";

// NOTE: RateLimiterMemory stores counters in-process. In multi-instance / serverless
// deployments, replace with RateLimiterRedis (backed by Redis) for shared state.
// Example: new RateLimiterRedis({ storeClient, keyPrefix: "ip", points: 60, duration: 60 });

const ipLimiter = new RateLimiterMemory({
  keyPrefix: "ip",
  points: 60,
  duration: 60,
});

const apiKeyLimiter = new RateLimiterMemory({
  keyPrefix: "apikey",
  points: 30,
  duration: 60,
});

const visionIpLimiter = new RateLimiterMemory({
  keyPrefix: "vision_ip",
  points: 10,
  duration: 60,
});

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp;
  return "unknown";
}

export async function checkIpLimit(
  req: NextRequest,
  limiter: RateLimiterMemory = ipLimiter
): Promise<NextResponse | null> {
  const ip = getClientIp(req);
  try {
    await limiter.consume(ip);
    return null;
  } catch {
    return NextResponse.json(
      { error: "请求过于频繁，请稍后再试", code: 429 },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }
}

export async function checkApiKeyLimit(apiKey: string): Promise<NextResponse | null> {
  try {
    await apiKeyLimiter.consume(apiKey);
    return null;
  } catch {
    return NextResponse.json(
      { error: "API 调用频次超限，请稍后再试", code: 429 },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }
}

export { visionIpLimiter };
