import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { comparePassword, hashPassword, signJwt, setAuthCookies } from "@/lib/auth";

export async function POST(req: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ success: false, msg: "Demo login disabled in production" }, { status: 403 });
  }

  let body: { username?: string; password?: string; remember?: boolean; operator_name?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, msg: "请求体解析失败" }, { status: 400 });
  }

  const username = (body.username || "").trim();
  const password = (body.password || "").trim();
  const remember = body.remember === true;

  if (!username || !password) {
    return NextResponse.json({ success: false, msg: "账号和密码不能为空" }, { status: 400 });
  }

  const { data: user, error } = await supabaseAdmin
    .from("users")
    .select("id, username, password_hash, operator_name, role")
    .eq("username", username)
    .single();

  if (error || !user) {
    const { data: anyUser } = await supabaseAdmin.from("users").select("id").limit(1);
    if (!anyUser || anyUser.length === 0) {
      const operatorName = (body.operator_name || "").trim() || "系统管理员";
      const demoPassword = process.env.DEMO_ADMIN_PASSWORD;
      if (!demoPassword) {
        return NextResponse.json({ success: false, msg: "DEMO_ADMIN_PASSWORD 环境变量未设置" }, { status: 500 });
      }
      const hashed = await hashPassword(demoPassword);
      const { data: newUser, error: createErr } = await supabaseAdmin
        .from("users")
        .insert({
          username: "admin",
          password_hash: hashed,
          operator_name: operatorName,
          role: "admin",
        })
        .select("id, username, password_hash, operator_name, role")
        .single();

      if (createErr || !newUser) {
        return NextResponse.json({ success: false, msg: "初始化默认管理员失败" }, { status: 500 });
      }

      if (username === "admin" && password === demoPassword) {
        const token = await signJwt({
          sub: newUser.id,
          username: newUser.username,
          operatorName: newUser.operator_name,
          role: newUser.role,
        });
        const response = NextResponse.json({ success: true, msg: "登录成功", user: { username: newUser.username, operatorName: newUser.operator_name } });
        return setAuthCookies(response, { token, operatorName: newUser.operator_name, remember });
      }
    }

    return NextResponse.json({ success: false, msg: "账号或密码错误" }, { status: 401 });
  }

  const valid = await comparePassword(password, user.password_hash);
  if (!valid) {
    return NextResponse.json({ success: false, msg: "账号或密码错误" }, { status: 401 });
  }

  const token = await signJwt({
    sub: user.id,
    username: user.username,
    operatorName: user.operator_name,
    role: user.role,
  });

  const response = NextResponse.json({ success: true, msg: "登录成功", user: { username: user.username, operatorName: user.operator_name } });
  return setAuthCookies(response, { token, operatorName: user.operator_name, remember });
}