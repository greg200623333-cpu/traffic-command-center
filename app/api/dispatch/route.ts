import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession } from "@/lib/auth";
import { checkIpLimit } from "@/lib/rate-limiter";

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }

    const ipLimit = await checkIpLimit(req);
    if (ipLimit) return ipLimit;

    const body = (await req.json()) as {
      diagnostic_id: string;
      tactic_selected: string;
    };

    if (!body.diagnostic_id || !body.tactic_selected) {
      return NextResponse.json(
        { error: "缺少必要参数: diagnostic_id, tactic_selected" },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("dispatch_orders")
      .insert({
        diagnostic_id: body.diagnostic_id,
        tactic_selected: body.tactic_selected,
        status: "DISPATCHED",
      })
      .select("id, diagnostic_id, tactic_selected, status, created_at, updated_at")
      .single();

    if (error || !data) {
      console.error("[Dispatch] 创建工单失败:", error);
      return NextResponse.json(
        { error: "创建工单失败" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, order: data });
  } catch (err) {
    console.error("[Dispatch] 未捕获异常:", err);
    return NextResponse.json(
      { error: "系统级故障", detail: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }

    const ipLimit = await checkIpLimit(req);
    if (ipLimit) return ipLimit;

    const body = (await req.json()) as {
      id: string;
      status: "PENDING" | "DISPATCHED" | "EN_ROUTE" | "RESOLVED";
    };

    if (!body.id || !body.status) {
      return NextResponse.json(
        { error: "缺少必要参数: id, status" },
        { status: 400 }
      );
    }

    const VALID_STATUSES = ["PENDING", "DISPATCHED", "EN_ROUTE", "RESOLVED"];
    if (!VALID_STATUSES.includes(body.status)) {
      return NextResponse.json(
        { error: `无效状态: ${body.status}，有效值为 ${VALID_STATUSES.join(", ")}` },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("dispatch_orders")
      .update({ status: body.status })
      .eq("id", body.id)
      .select("id, diagnostic_id, tactic_selected, status, created_at, updated_at")
      .single();

    if (error || !data) {
      console.error("[Dispatch] 更新工单失败:", error);
      return NextResponse.json(
        { error: "更新工单失败" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, order: data });
  } catch (err) {
    console.error("[Dispatch] 未捕获异常:", err);
    return NextResponse.json(
      { error: "系统级故障" },
      { status: 500 }
    );
  }
}
