import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hashPassword, signJwt, setAuthCookies } from "@/lib/auth";

export async function POST(req: Request) {
  let body: { username?: string; password?: string; confirmPassword?: string; operator_name?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, msg: "请求体解析失败" }, { status: 400 });
  }

  const username = (body.username || "").trim();
  const password = (body.password || "").trim();
  const confirmPassword = (body.confirmPassword || "").trim();
  const operatorName = (body.operator_name || "").trim() || username;

  if (!username || !password) {
    return NextResponse.json({ success: false, msg: "账号和密码不能为空" }, { status: 400 });
  }

  if (password.length < 8) {
    return NextResponse.json({ success: false, msg: "密码长度至少 8 位" }, { status: 400 });
  }

  if (password !== confirmPassword) {
    return NextResponse.json({ success: false, msg: "两次输入的密码不一致" }, { status: 400 });
  }

  const { data: existing } = await supabaseAdmin
    .from("users")
    .select("id")
    .eq("username", username)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ success: false, msg: "该账号已存在" }, { status: 409 });
  }

  const hashed = await hashPassword(password);
  const { data: newUser, error } = await supabaseAdmin
    .from("users")
    .insert({
      username,
      password_hash: hashed,
      operator_name: operatorName,
      role: "operator",
    })
    .select("id, username, operator_name, role")
    .single();

  if (error || !newUser) {
    if (error?.code === "23505") {
      return NextResponse.json({ success: false, msg: "该账号已存在" }, { status: 409 });
    }
    return NextResponse.json({ success: false, msg: "注册失败，请稍后重试" }, { status: 500 });
  }

  const token = await signJwt({
    sub: newUser.id,
    username: newUser.username,
    operatorName: newUser.operator_name,
    role: newUser.role,
  });

  const response = NextResponse.json({
    success: true,
    msg: "注册成功",
    user: { username: newUser.username, operatorName: newUser.operator_name },
  });

  return setAuthCookies(response, { token, operatorName: newUser.operator_name, remember: false });
}
