"use client";

import { useCallback, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Terminal,
  ShieldAlert,
  Zap,
  ArrowRight,
  Check,
  User,
  Lock,
} from "lucide-react";

export default function LoginClientPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirect") || "/console";
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remember, setRemember] = useState(false);
  const [entering, setEntering] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const handleEnter = useCallback(async () => {
    setError(null);

    if (!username.trim() || !password.trim()) {
      setError("校验失败：请输入账号和密码");
      return;
    }

    setLoading(true);

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      const res = await fetch("/api/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password: password.trim(), remember }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.msg || `登录失败 (${res.status})`);
      }

      setEntering(true);
      router.push(redirectTo);
    } catch (err) {
      console.error("[LOGIN] 登录异常:", err);
      if (err instanceof Error && err.name === "AbortError") {
        setError("请求超时：登录网关无响应，请检查终端是否有编译错误");
      } else {
        setError(err instanceof Error ? err.message : "系统级故障：登录网关异常");
      }
      setLoading(false);
      setEntering(false);
    }
  }, [router, remember, username, password]);

  return (
    <div className="min-h-screen bg-tactical-radial flex items-center justify-center px-4 relative overflow-hidden">

      <div className="absolute inset-0 scan-grid opacity-30 pointer-events-none" />
      <div className="absolute inset-0 crosshair-overlay opacity-20 pointer-events-none" />

      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="scan-line-h" />
      </div>

      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 0%, transparent 50%, rgba(0,0,0,0.4) 100%)",
        }}
      />

      <div className="w-full max-w-sm relative z-10">

        <div className="mb-8 flex items-center justify-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-sm border border-radar-green/30 bg-radar-green/10 crt-glow">
            <Terminal className="h-5 w-5 text-radar-green" />
          </div>
          <div className="text-center">
            <h1 className="text-lg font-bold tracking-wider text-tactical-highlight tactical-text-glow-green">
              数脉交管
            </h1>
            <p className="text-[10px] uppercase tracking-widest text-tactical-text">
              开发者控制台 · 战术登录网关
            </p>
          </div>
        </div>

        <div className="corner-brackets relative overflow-hidden p-6 bg-[#0D1117]/60 backdrop-blur-xl border border-white/5 rounded-sm">

          <div className="corner-brackets-bl" />
          <div className="corner-brackets-br" />

          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

          <div className="space-y-4 relative">
            <div className="text-center">
              <div className="text-sm font-bold text-tactical-highlight tracking-wider">
                开发者控制台入口
              </div>
              <div className="mt-1 text-xs text-tactical-text/60">
                JWT 安全认证 · 无邮箱验证
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-sm border border-danger-red/30 bg-danger-red/10 px-3 py-2 text-xs text-danger-red crt-glow">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            <div className="space-y-3">
              <div className="relative group">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-tactical-text/40 group-focus-within:text-radar-green/60 transition-colors" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="请输入账号"
                  autoComplete="username"
                  className="w-full rounded-sm border border-tactical-border bg-[#0a0a0a]/60 py-2 pl-9 pr-3 text-xs text-tactical-highlight placeholder:text-tactical-text/30 focus:border-radar-green/50 focus:outline-none transition-all focus:shadow-[0_0_8px_rgba(0,255,136,0.1)]"
                />
              </div>
              <div className="relative group">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-tactical-text/40 group-focus-within:text-radar-green/60 transition-colors" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="请输入密码"
                  autoComplete="current-password"
                  className="w-full rounded-sm border border-tactical-border bg-[#0a0a0a]/60 py-2 pl-9 pr-3 text-xs text-tactical-highlight placeholder:text-tactical-text/30 focus:border-radar-green/50 focus:outline-none transition-all focus:shadow-[0_0_8px_rgba(0,255,136,0.1)]"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !loading && !entering) {
                      handleEnter();
                    }
                  }}
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer select-none group min-h-[44px]">
              <div
                className={`flex h-5 w-5 items-center justify-center rounded-sm border transition-all ${
                  remember
                    ? "border-radar-green bg-radar-green/20 shadow-[0_0_6px_rgba(0,255,136,0.15)]"
                    : "border-tactical-border bg-tactical-panel group-hover:border-radar-green/40"
                }`}
                onClick={() => setRemember((v) => !v)}
              >
                {remember && <Check className="h-3.5 w-3.5 text-radar-green" />}
              </div>
              <span className={`text-[11px] transition-colors ${remember ? "text-radar-green" : "text-tactical-text group-hover:text-tactical-highlight"}`}>
                15 天免密登录
              </span>
            </label>

            <button
              onClick={handleEnter}
              disabled={loading || entering}
              className={`flex w-full items-center justify-center gap-2 rounded-sm border px-4 py-2.5 text-sm font-bold uppercase tracking-wider transition-all ${
                loading || entering
                  ? "border-tactical-border bg-tactical-panel text-tactical-text cursor-not-allowed"
                  : "border-radar-green/40 bg-radar-green/10 text-radar-green hover:bg-radar-green/20 tactical-text-glow-green crt-glow"
              }`}
            >
              {entering ? (
                <>
                  正在进入控制台...
                  <ArrowRight className="h-4 w-4 animate-pulse" />
                </>
              ) : loading ? (
                "接入中..."
              ) : (
                <>
                  进入开发者控制台
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-gradient-to-r from-transparent via-tactical-border to-transparent" />
              <span className="text-[10px] uppercase tracking-widest text-tactical-text/50">
                或
              </span>
              <div className="h-px flex-1 bg-gradient-to-r from-transparent via-tactical-border to-transparent" />
            </div>

            <Link
              href="/register"
              className="flex w-full items-center justify-center gap-2 rounded-sm border border-radar-green/30 bg-radar-green/5 px-4 py-2.5 text-sm font-bold uppercase tracking-wider text-radar-green transition-colors hover:bg-radar-green/10"
            >
              <User className="h-4 w-4" />
              注册新账号
            </Link>

            <Link
              href="/command"
              className="flex w-full items-center justify-center gap-2 rounded-sm border border-alert-yellow/30 bg-alert-yellow/5 px-4 py-2.5 text-sm font-bold uppercase tracking-wider text-alert-yellow transition-colors hover:bg-alert-yellow/10 crt-glow-yellow"
            >
              <Zap className="h-4 w-4" />
              返回全局态势推演
            </Link>
          </div>
        </div>

        <div className="mt-6 text-center text-[9px] text-tactical-text/30 font-mono">
          SYS.VER 3.1.0-SAAS | AUTH_GATEWAY: JWT_HS256
        </div>
      </div>
    </div>
  );
}
