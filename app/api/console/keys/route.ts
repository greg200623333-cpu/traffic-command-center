import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { checkIpLimit } from "@/lib/rate-limiter";
import { getSession } from "@/lib/auth";

function generateApiKey(): string {
  const random = randomBytes(32);
  return "sk-shumai-" + random.toString("base64url").slice(0, 32);
}

async function requireAuth(req: NextRequest): Promise<NextResponse | null> {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }
  return null;
}

export async function GET(req: NextRequest) {
  const authErr = await requireAuth(req);
  if (authErr) return authErr;

  const ipLimit = await checkIpLimit(req);
  if (ipLimit) return ipLimit;

  const { data, error } = await supabaseAdmin
    .from("api_keys")
    .select("id, key, agency_name, status, engine_scope, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[Console API] 查询密钥失败:", error);
    return NextResponse.json({ error: "查询失败" }, { status: 500 });
  }

  return NextResponse.json({ keys: data ?? [] });
}

export async function POST(req: NextRequest) {
  try {
    const authErr = await requireAuth(req);
    if (authErr) return authErr;

    const ipLimit = await checkIpLimit(req);
    if (ipLimit) return ipLimit;

    const body = (await req.json()) as { agency_name?: string; engine_scope?: "turbo" | "pro" };
    const agencyName = body.agency_name?.trim() || "未命名机构";
    const engineScope = body.engine_scope === "turbo" ? "turbo" : "pro";
    const newKey = generateApiKey();

    const { data, error } = await supabaseAdmin
      .from("api_keys")
      .insert({
        key: newKey,
        agency_name: agencyName,
        engine_scope: engineScope,
        status: "active",
      })
      .select("id, key, agency_name, status, engine_scope, created_at")
      .single();

    if (error || !data) {
      console.error("[Console API] 生成密钥失败:", error);
      return NextResponse.json({ error: "生成密钥失败" }, { status: 500 });
    }

    return NextResponse.json({ key: data });
  } catch {
    return NextResponse.json({ error: "请求格式错误" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const authErr = await requireAuth(req);
    if (authErr) return authErr;

    const ipLimit = await checkIpLimit(req);
    if (ipLimit) return ipLimit;

    const { searchParams } = new URL(req.url);
    const key = searchParams.get("key");
    const permanent = searchParams.get("permanent") === "true";

    if (!key) {
      return NextResponse.json({ error: "缺少 key 参数" }, { status: 400 });
    }

    if (permanent) {
      const { error: delErr } = await supabaseAdmin
        .from("api_keys")
        .delete()
        .eq("key", key);

      if (delErr) {
        console.error("[Console API] 永久删除密钥失败:", delErr);
        return NextResponse.json({ error: "删除失败" }, { status: 500 });
      }
    } else {
      const { error } = await supabaseAdmin
        .from("api_keys")
        .update({ status: "revoked" })
        .eq("key", key);

      if (error) {
        console.error("[Console API] 撤销密钥失败:", error);
        return NextResponse.json({ error: "撤销失败" }, { status: 500 });
      }
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "请求格式错误" }, { status: 400 });
  }
}