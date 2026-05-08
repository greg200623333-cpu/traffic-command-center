"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Terminal, Home, Shield, User, Clock, LogOut, ArrowLeft,
  Edit3, Check, X, Lock, KeyRound, AlertCircle, Server,
} from "lucide-react";

interface Profile {
  username: string;
  operatorName: string;
  role: string;
}

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const [editingName, setEditingName] = useState(false);
  const [editNameValue, setEditNameValue] = useState("");
  const [nameSaving, setNameSaving] = useState(false);
  const [nameMsg, setNameMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [editingPwd, setEditingPwd] = useState(false);
  const [pwdForm, setPwdForm] = useState({ current: "", newPwd: "", confirm: "" });
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdMsg, setPwdMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchProfile = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session");
      if (!res.ok) { router.replace("/login"); return; }
      const data = await res.json();
      setProfile({
        username: data.username || "",
        operatorName: data.operatorName || "",
        role: data.role || "",
      });
      setEditNameValue(data.operatorName || "");
    } catch {
      router.replace("/login");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => { fetchProfile(); }, [fetchProfile]);

  const startEditName = () => {
    setEditNameValue(profile?.operatorName || "");
    setNameMsg(null);
    setEditingName(true);
  };

  const cancelEditName = () => {
    setEditingName(false);
    setNameMsg(null);
  };

  const saveName = useCallback(async () => {
    if (!editNameValue.trim()) return;
    setNameSaving(true);
    setNameMsg(null);
    try {
      const res = await fetch("/api/auth/update-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ operator_name: editNameValue.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setNameMsg({ type: "error", text: data.msg || "更新失败" });
      } else {
        setNameMsg({ type: "success", text: "呼号更新成功" });
        setProfile((prev) => prev ? { ...prev, operatorName: data.operatorName } : prev);
        setEditingName(false);
      }
    } catch {
      setNameMsg({ type: "error", text: "网络异常" });
    } finally {
      setNameSaving(false);
    }
  }, [editNameValue]);

  const handlePwdChange = (field: string, value: string) => {
    setPwdForm((prev) => ({ ...prev, [field]: value }));
    setPwdMsg(null);
  };

  const savePassword = useCallback(async () => {
    const { current, newPwd, confirm } = pwdForm;
    if (!current) { setPwdMsg({ type: "error", text: "请输入当前密码" }); return; }
    if (!newPwd || newPwd.length < 6) { setPwdMsg({ type: "error", text: "新密码至少 6 位" }); return; }
    if (newPwd !== confirm) { setPwdMsg({ type: "error", text: "两次输入的新密码不一致" }); return; }

    setPwdSaving(true);
    setPwdMsg(null);
    try {
      const res = await fetch("/api/auth/update-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current_password: current, new_password: newPwd }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setPwdMsg({ type: "error", text: data.msg || "密码修改失败" });
      } else {
        setPwdMsg({ type: "success", text: "密码修改成功" });
        setPwdForm({ current: "", newPwd: "", confirm: "" });
        setEditingPwd(false);
      }
    } catch {
      setPwdMsg({ type: "error", text: "网络异常" });
    } finally {
      setPwdSaving(false);
    }
  }, [pwdForm]);

  const handleLogout = useCallback(async () => {
    await fetch("/api/auth/demo-logout", { method: "POST" });
    router.replace("/login");
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-tactical-radial flex items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-radar-green/30 border-t-radar-green" />
      </div>
    );
  }

  if (!profile) return null;

  const roleBadge: Record<string, { label: string; color: string }> = {
    admin: { label: "系统管理员", color: "text-alert-yellow border-alert-yellow/30 bg-alert-yellow/5" },
    operator: { label: "交管操作员", color: "text-radar-green border-radar-green/30 bg-radar-green/5" },
    viewer: { label: "只读观察员", color: "text-blue-400 border-blue-400/30 bg-blue-400/5" },
  };
  const badge = roleBadge[profile.role]! || roleBadge.viewer!;

  return (
    <div className="min-h-screen bg-tactical-radial relative overflow-hidden">
      <div className="absolute inset-0 scan-grid opacity-20 pointer-events-none" />
      <div className="absolute inset-0 crosshair-overlay opacity-10 pointer-events-none" />

      <header className="glass-nav relative z-10">
        <div className="mx-auto max-w-2xl px-4 py-3 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-sm border border-radar-green/30 bg-radar-green/10 crt-glow">
              <Terminal className="h-4 w-4 text-radar-green" />
            </div>
            <h1 className="text-sm font-bold tracking-wider text-tactical-highlight tactical-text-glow-green">数脉交管</h1>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/console"
              className="hidden sm:flex items-center gap-1.5 rounded-sm border border-radar-green/30 bg-radar-green/5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-radar-green transition-all hover:border-radar-green/60 hover:bg-radar-green/10"
            >
              <Server className="h-3 w-3" />
              控制台
            </Link>
            <Link
              href="/command"
              className="flex items-center gap-1.5 rounded-sm border border-tactical-border bg-tactical-panel/50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-tactical-text transition-all hover:border-radar-green/40 hover:text-radar-green"
            >
              <ArrowLeft className="h-3 w-3" />
              指挥台
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-xl border border-white/10 bg-white/[0.04] backdrop-blur-md p-8">
          {/* Avatar + Basic Info */}
          <div className="flex items-center gap-4 mb-8">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-radar-green/30 bg-radar-green/10">
              <User className="h-7 w-7 text-radar-green" />
            </div>
            <div className="flex-1">
              {editingName ? (
                <div className="flex items-center gap-2">
                  <input
                    value={editNameValue}
                    onChange={(e) => setEditNameValue(e.target.value)}
                    maxLength={50}
                    className="flex-1 rounded-sm border border-radar-green/30 bg-black/40 px-2 py-1 text-sm font-bold text-tactical-highlight outline-none focus:border-radar-green/60"
                    autoFocus
                  />
                  <button
                    onClick={saveName}
                    disabled={nameSaving || !editNameValue.trim()}
                    className="rounded-sm border border-radar-green/30 bg-radar-green/10 p-1 text-radar-green hover:bg-radar-green/20 disabled:opacity-40"
                  >
                    {nameSaving ? (
                      <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-radar-green border-t-transparent" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button onClick={cancelEditName} className="rounded-sm border border-tactical-border p-1 text-tactical-text/50 hover:text-tactical-text">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold tracking-wider text-tactical-highlight">{profile.operatorName}</h2>
                  <button
                    onClick={startEditName}
                    className="rounded-sm p-1 text-tactical-text/30 hover:text-radar-green transition-colors"
                    title="修改呼号"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              {nameMsg && (
                <p className={`text-[10px] mt-0.5 ${nameMsg.type === "success" ? "text-radar-green" : "text-danger-red"}`}>
                  {nameMsg.text}
                </p>
              )}
              <p className="text-xs text-tactical-text/50 font-mono">@{profile.username}</p>
            </div>
          </div>

          {/* Info Cards */}
          <div className="space-y-3">
            <div className="rounded-lg border border-white/5 bg-white/[0.02] px-4 py-3">
              <div className="flex items-center gap-3">
                <Shield className="h-4 w-4 text-tactical-text/40" />
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-tactical-text/40">账号角色</div>
                  <span className={`inline-block mt-1 rounded-sm border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${badge.color}`}>
                    {badge.label}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-white/5 bg-white/[0.02] px-4 py-3">
              <div className="flex items-center gap-3">
                <User className="h-4 w-4 text-tactical-text/40" />
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-tactical-text/40">用户名</div>
                  <div className="text-sm font-mono text-tactical-highlight">{profile.username}</div>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-white/5 bg-white/[0.02] px-4 py-3">
              <div className="flex items-center gap-3">
                <Clock className="h-4 w-4 text-tactical-text/40" />
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-tactical-text/40">会话状态</div>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="relative inline-flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-radar-green opacity-75" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-radar-green" />
                    </span>
                    <span className="text-xs font-mono text-radar-green">已认证</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Password Change Section */}
          <div className="mt-6 rounded-lg border border-white/5 bg-white/[0.02] overflow-hidden">
            <button
              onClick={() => { setEditingPwd(!editingPwd); setPwdMsg(null); if (!editingPwd) setPwdForm({ current: "", newPwd: "", confirm: "" }); }}
              className="w-full flex items-center justify-between px-4 py-3 text-left transition-colors hover:bg-white/[0.02]"
            >
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-tactical-text/40" />
                <span className="text-xs font-bold uppercase tracking-wider text-tactical-text">修改密码</span>
              </div>
              <KeyRound className={`h-3.5 w-3.5 transition-transform ${editingPwd ? "rotate-90 text-radar-green" : "text-tactical-text/30"}`} />
            </button>

            {editingPwd && (
              <div className="px-4 pb-4 space-y-3">
                <div>
                  <label className="text-[10px] uppercase tracking-widest text-tactical-text/50">当前密码</label>
                  <input
                    type="password"
                    value={pwdForm.current}
                    onChange={(e) => handlePwdChange("current", e.target.value)}
                    className="w-full rounded-sm border border-tactical-border bg-black/40 px-3 py-2 text-xs text-tactical-highlight outline-none transition-all focus:border-radar-green/40 mt-1"
                    placeholder="输入当前密码"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-widest text-tactical-text/50">新密码</label>
                  <input
                    type="password"
                    value={pwdForm.newPwd}
                    onChange={(e) => handlePwdChange("newPwd", e.target.value)}
                    className="w-full rounded-sm border border-tactical-border bg-black/40 px-3 py-2 text-xs text-tactical-highlight outline-none transition-all focus:border-radar-green/40 mt-1"
                    placeholder="至少 6 位"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-widest text-tactical-text/50">确认新密码</label>
                  <input
                    type="password"
                    value={pwdForm.confirm}
                    onChange={(e) => handlePwdChange("confirm", e.target.value)}
                    className="w-full rounded-sm border border-tactical-border bg-black/40 px-3 py-2 text-xs text-tactical-highlight outline-none transition-all focus:border-radar-green/40 mt-1"
                    placeholder="再次输入新密码"
                  />
                </div>

                {pwdMsg && (
                  <div className={`flex items-center gap-1.5 text-[10px] ${pwdMsg.type === "success" ? "text-radar-green" : "text-danger-red"}`}>
                    <AlertCircle className="h-3 w-3 shrink-0" />
                    {pwdMsg.text}
                  </div>
                )}

                <button
                  onClick={savePassword}
                  disabled={pwdSaving}
                  className="w-full flex items-center justify-center gap-2 rounded-sm border border-radar-green/30 bg-radar-green/10 px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-radar-green transition-all hover:bg-radar-green/20 hover:border-radar-green/50 disabled:opacity-40"
                >
                  {pwdSaving ? (
                    <>
                      <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-radar-green border-t-transparent" />
                      保存中...
                    </>
                  ) : (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      更新密码
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="mt-8 flex gap-3">
            <Link
              href="/console"
              className="flex-1 flex items-center justify-center gap-2 rounded-sm border border-radar-green/30 bg-radar-green/5 px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-radar-green transition-all hover:border-radar-green/60 hover:bg-radar-green/10"
            >
              <Shield className="h-3.5 w-3.5" />
              开发者控制台
            </Link>
            <button
              onClick={handleLogout}
              className="flex items-center justify-center gap-2 rounded-sm border border-danger-red/20 bg-danger-red/5 px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-danger-red transition-all hover:border-danger-red/50 hover:bg-danger-red/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              登出
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
