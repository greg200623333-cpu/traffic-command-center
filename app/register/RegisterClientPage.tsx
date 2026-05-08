"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Terminal,
  ShieldAlert,
  Zap,
  ArrowRight,
  User,
  Lock,
  Check,
} from "lucide-react";

export default function RegisterClientPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [operatorName, setOperatorName] = useState("");

  const handleRegister = useCallback(async () => {
    setError(null);

    if (!username.trim() || !password.trim()) {
      setError("校验失败：请输入账号和密码");
      return;
    }

    if (password.length < 6) {
      setError("校验失败：密码长度至少 6 位");
      return;
    }

    if (password !== confirmPassword) {
      setError("校验失败：两次输入的密码不一致");
      return;
    }

    setLoading(true);

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          password: password.trim(),
          confirmPassword: confirmPassword.trim(),
          operator_name: operatorName.trim() || username.trim(),
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.msg || `注册失败 (${res.status})`);
      }

      router.push("/console");
    } catch (err) {
      console.error("[REGISTER] 注册异常:", err);
      if (err instanceof Error && err.name === "AbortError") {
        setError("请求超时：注册网关无响应，请检查终端是否有编译错误");
      } else {
        setError(err instanceof Error ? err.message : "系统级故障：注册网关异常");
      }
      setLoading(false);
    }
  }, [username, password, confirmPassword, operatorName, router]);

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
              开发者控制台 · 战术注册网关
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
                注册新账号
              </div>
              <div className="mt-1 text-xs text-tactical-text/60">
                创建控制台访问凭证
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
                  placeholder="请输入密码（至少 6 位）"
                  className="w-full rounded-sm border border-tactical-border bg-[#0a0a0a]/60 py-2 pl-9 pr-3 text-xs text-tactical-highlight placeholder:text-tactical-text/30 focus:border-radar-green/50 focus:outline-none transition-all focus:shadow-[0_0_8px_rgba(0,255,136,0.1)]"
                />
              </div>
              <div className="relative group">
                <Check className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-tactical-text/40 group-focus-within:text-radar-green/60 transition-colors" />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="请再次输入密码"
                  className="w-full rounded-sm border border-tactical-border bg-[#0a0a0a]/60 py-2 pl-9 pr-3 text-xs text-tactical-highlight placeholder:text-tactical-text/30 focus:border-radar-green/50 focus:outline-none transition-all focus:shadow-[0_0_8px_rgba(0,255,136,0.1)]"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !loading) {
                      handleRegister();
                    }
                  }}
                />
              </div>
              <div className="relative group">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-tactical-text/40 group-focus-within:text-radar-green/60 transition-colors" />
                <input
                  type="text"
                  value={operatorName}
                  onChange={(e) => setOperatorName(e.target.value)}
                  placeholder="操作人员呼号（如：张警官-01）"
                  className="w-full rounded-sm border border-tactical-border bg-[#0a0a0a]/60 py-2 pl-9 pr-3 text-xs text-tactical-highlight placeholder:text-tactical-text/30 focus:border-radar-green/50 focus:outline-none transition-all focus:shadow-[0_0_8px_rgba(0,255,136,0.1)]"
                />
              </div>
            </div>

            <button
              onClick={handleRegister}
              disabled={loading}
              className={`flex w-full items-center justify-center gap-2 rounded-sm border px-4 py-2.5 text-sm font-bold uppercase tracking-wider transition-all ${
                loading
                  ? "border-tactical-border bg-tactical-panel text-tactical-text cursor-not-allowed"
                  : "border-radar-green/40 bg-radar-green/10 text-radar-green hover:bg-radar-green/20 tactical-text-glow-green crt-glow"
              }`}
            >
              {loading ? (
                "注册中..."
              ) : (
                <>
                  创建账号并进入控制台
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
              href="/login"
              className="flex w-full items-center justify-center gap-2 rounded-sm border border-alert-yellow/30 bg-alert-yellow/5 px-4 py-2.5 text-sm font-bold uppercase tracking-wider text-alert-yellow transition-colors hover:bg-alert-yellow/10 crt-glow-yellow"
            >
              <Zap className="h-4 w-4" />
              返回登录页面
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
