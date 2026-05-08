import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession, comparePassword, hashPassword } from "@/lib/auth";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ success: false, msg: "未登录" }, { status: 401 });
  }

  let body: { old_password?: string; new_password?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, msg: "请求体解析失败" }, { status: 400 });
  }

  const oldPassword = (body.old_password || "").trim();
  const newPassword = (body.new_password || "").trim();

  if (!oldPassword || !newPassword) {
    return NextResponse.json({ success: false, msg: "旧密码和新密码不能为空" }, { status: 400 });
  }

  if (newPassword.length < 8) {
    return NextResponse.json({ success: false, msg: "新密码长度至少 8 位" }, { status: 400 });
  }

  const { data: user, error: fetchErr } = await supabaseAdmin
    .from("users")
    .select("password_hash")
    .eq("id", session.sub)
    .single();

  if (fetchErr || !user) {
    return NextResponse.json({ success: false, msg: "用户不存在" }, { status: 404 });
  }

  const valid = await comparePassword(oldPassword, user.password_hash);
  if (!valid) {
    return NextResponse.json({ success: false, msg: "旧密码错误" }, { status: 401 });
  }

  const hashed = await hashPassword(newPassword);
  const { error: updateErr } = await supabaseAdmin
    .from("users")
    .update({ password_hash: hashed })
    .eq("id", session.sub);

  if (updateErr) {
    return NextResponse.json({ success: false, msg: "密码修改失败" }, { status: 500 });
  }

  return NextResponse.json({ success: true, msg: "密码修改成功" });
}
