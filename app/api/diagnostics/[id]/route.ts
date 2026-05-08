import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession } from "@/lib/auth";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "未登录，无法删除记录" }, { status: 401 });
  }

  const { id } = await params;

  if (!id) {
    return NextResponse.json(
      { error: "缺少诊断记录 ID" },
      { status: 400 }
    );
  }

  try {
    const { data: record, error: fetchError } = await supabaseAdmin
      .from("traffic_diagnostics")
      .select("id, image_url")
      .eq("id", id)
      .single();

    if (fetchError || !record) {
      return NextResponse.json(
        { error: "记录不存在或查询失败" },
        { status: 404 }
      );
    }

    const { error: orderDeleteError } = await supabaseAdmin
      .from("dispatch_orders")
      .delete()
      .eq("diagnostic_id", id);

    if (orderDeleteError) {
      console.error("[DELETE] 关联工单删除失败:", orderDeleteError);
    }

    const { error: diagDeleteError } = await supabaseAdmin
      .from("traffic_diagnostics")
      .delete()
      .eq("id", id);

    if (diagDeleteError) {
      console.error("[DELETE] 诊断记录删除失败:", diagDeleteError);
      return NextResponse.json(
        { error: "诊断记录删除失败" },
        { status: 500 }
      );
    }

    if (record.image_url) {
      try {
        const url = new URL(record.image_url);
        const pathMatch = url.pathname.match(
          /\/storage\/v1\/object\/public\/traffic-images\/(.+)/
        );
        if (pathMatch?.[1]) {
          const filePath = pathMatch[1];
          const { error: storageError } = await supabaseAdmin.storage
            .from("traffic-images")
            .remove([filePath]);
          if (storageError) {
            console.error("[DELETE] Storage 图片清理失败:", storageError);
          }
        }
      } catch (urlErr) {
        console.error("[DELETE] image_url 解析失败:", urlErr);
      }
    }

    return NextResponse.json({ success: true, id }, { status: 200 });
  } catch (err) {
    console.error("[DELETE] 未捕获异常:", err);
    return NextResponse.json(
      { error: "系统级故障：删除操作异常" },
      { status: 500 }
    );
  }
}
