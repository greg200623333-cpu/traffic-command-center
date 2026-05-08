import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession, signJwt, setAuthCookies, comparePassword, hashPassword } from "@/lib/auth";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ success: false, msg: "未登录" }, { status: 401 });
  }

  let body: { operator_name?: string; current_password?: string; new_password?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, msg: "请求体解析失败" }, { status: 400 });
  }

  const operatorName = (body.operator_name || "").trim();
  const currentPassword = (body.current_password || "").trim();
  const newPassword = (body.new_password || "").trim();

  if (currentPassword || newPassword) {
    if (!currentPassword) {
      return NextResponse.json({ success: false, msg: "请输入当前密码" }, { status: 400 });
    }
    if (!newPassword) {
      return NextResponse.json({ success: false, msg: "请输入新密码" }, { status: 400 });
    }
    if (newPassword.length < 8) {
      return NextResponse.json({ success: false, msg: "新密码长度至少 8 位" }, { status: 400 });
    }
    if (currentPassword === newPassword) {
      return NextResponse.json({ success: false, msg: "新密码不能与当前密码相同" }, { status: 400 });
    }

    const { data: user } = await supabaseAdmin
      .from("users")
      .select("password_hash")
      .eq("id", session.sub)
      .single();

    if (!user?.password_hash) {
      return NextResponse.json({ success: false, msg: "账号异常，无法修改密码" }, { status: 500 });
    }

    const valid = await comparePassword(currentPassword, user.password_hash);
    if (!valid) {
      return NextResponse.json({ success: false, msg: "当前密码不正确" }, { status: 403 });
    }

    const hashed = await hashPassword(newPassword);
    const { error: pwError } = await supabaseAdmin
      .from("users")
      .update({ password_hash: hashed })
      .eq("id", session.sub);

    if (pwError) {
      return NextResponse.json({ success: false, msg: "密码更新失败" }, { status: 500 });
    }

    if (operatorName && operatorName.length <= 50) {
      await supabaseAdmin
        .from("users")
        .update({ operator_name: operatorName })
        .eq("id", session.sub);
    }

    const finalName = operatorName || session.operatorName;
    const token = await signJwt({
      sub: session.sub,
      username: session.username,
      operatorName: finalName,
      role: session.role,
    });
    const response = NextResponse.json({ success: true, msg: "密码修改成功", operatorName: finalName });
    return setAuthCookies(response, { token, operatorName: finalName, remember: false });
  }

  if (!operatorName) {
    return NextResponse.json({ success: false, msg: "呼号不能为空" }, { status: 400 });
  }
  if (operatorName.length > 50) {
    return NextResponse.json({ success: false, msg: "呼号不能超过50个字符" }, { status: 400 });
  }

  const { error } = await supabaseAdmin
    .from("users")
    .update({ operator_name: operatorName })
    .eq("id", session.sub);

  if (error) {
    return NextResponse.json({ success: false, msg: "更新失败" }, { status: 500 });
  }

  const token = await signJwt({
    sub: session.sub,
    username: session.username,
    operatorName,
    role: session.role,
  });

  const response = NextResponse.json({ success: true, msg: "呼号更新成功", operatorName });
  return setAuthCookies(response, { token, operatorName, remember: false });
}
