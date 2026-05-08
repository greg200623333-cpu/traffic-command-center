"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { User, Save, Lock, Check, X } from "lucide-react";
import { getCsrfHeaders } from "@/lib/client-csrf";

interface ProfileDropdownProps {
  operatorName: string;
  editName: string;
  onEditNameChange: (v: string) => void;
  onOperatorNameUpdated: (v: string) => void;
}

export default function ProfileDropdown({
  operatorName: _operatorName,
  editName,
  onEditNameChange,
  onOperatorNameUpdated,
}: ProfileDropdownProps) {
  const router = useRouter();
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  const handleUpdateProfile = useCallback(async () => {
    setProfileError(null);
    setProfileSuccess(null);
    setProfileLoading(true);

    try {
      const res = await fetch("/api/auth/update-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getCsrfHeaders() },
        body: JSON.stringify({ operator_name: editName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || "更新失败");

      onOperatorNameUpdated(data.operatorName);
      setProfileSuccess("呼号已更新");
      router.refresh();
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "更新失败");
    } finally {
      setProfileLoading(false);
    }
  }, [editName, router, onOperatorNameUpdated]);

  const handleChangePassword = useCallback(async () => {
    setProfileError(null);
    setProfileSuccess(null);
    setProfileLoading(true);

    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getCsrfHeaders() },
        body: JSON.stringify({ old_password: oldPassword, new_password: newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || "修改失败");

      setOldPassword("");
      setNewPassword("");
      setProfileSuccess("密码已修改");
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "修改失败");
    } finally {
      setProfileLoading(false);
    }
  }, [oldPassword, newPassword]);

  return (
    <div className="mt-2 space-y-3 rounded-sm border border-white/5 bg-[#0D1117]/80 p-3">
      {profileError && (
        <div className="flex items-center gap-1.5 rounded-sm border border-danger-red/30 bg-danger-red/10 px-2 py-1.5 text-[10px] text-danger-red">
          <X className="h-3 w-3 shrink-0" />
          {profileError}
        </div>
      )}
      {profileSuccess && (
        <div className="flex items-center gap-1.5 rounded-sm border border-radar-green/30 bg-radar-green/10 px-2 py-1.5 text-[10px] text-radar-green">
          <Check className="h-3 w-3 shrink-0" />
          {profileSuccess}
        </div>
      )}

      <div className="space-y-2">
        <label htmlFor="profile-edit-name" className="text-[10px] font-bold uppercase tracking-wider text-tactical-text/50">
          修改呼号
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <User className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-tactical-text/30" />
            <input
              id="profile-edit-name"
              name="operator_name"
              type="text"
              value={editName}
              onChange={(e) => onEditNameChange(e.target.value)}
              className="w-full rounded-sm border border-tactical-border bg-[#0a0a0a]/60 py-1.5 pl-7 pr-2 text-[11px] text-tactical-highlight placeholder:text-tactical-text/30 focus:border-radar-green/50 focus:outline-none"
            />
          </div>
          <button
            onClick={handleUpdateProfile}
            disabled={profileLoading || !editName.trim()}
            className="flex shrink-0 items-center gap-1 rounded-sm border border-radar-green/30 bg-radar-green/10 px-2.5 py-1.5 text-[10px] font-bold text-radar-green transition-colors hover:bg-radar-green/20 disabled:opacity-40"
          >
            <Save className="h-3 w-3" />
            保存
          </button>
        </div>
      </div>

      <div className="h-px bg-gradient-to-r from-transparent via-tactical-border to-transparent" />

      <div className="space-y-2">
        <label htmlFor="profile-old-password" className="text-[10px] font-bold uppercase tracking-wider text-tactical-text/50">
          重置密码
        </label>
        <div className="relative">
          <Lock className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-tactical-text/30" />
          <input
            id="profile-old-password"
            name="old_password"
            type="password"
            value={oldPassword}
            onChange={(e) => setOldPassword(e.target.value)}
            placeholder="当前密码"
            autoComplete="current-password"
            className="w-full rounded-sm border border-tactical-border bg-[#0a0a0a]/60 py-1.5 pl-7 pr-2 text-[11px] text-tactical-highlight placeholder:text-tactical-text/30 focus:border-radar-green/50 focus:outline-none"
          />
        </div>
        <div className="relative">
          <Lock className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-tactical-text/30" />
          <input
            id="profile-new-password"
            name="new_password"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="新密码（至少 8 位）"
            autoComplete="new-password"
            aria-label="新密码"
            className="w-full rounded-sm border border-tactical-border bg-[#0a0a0a]/60 py-1.5 pl-7 pr-2 text-[11px] text-tactical-highlight placeholder:text-tactical-text/30 focus:border-radar-green/50 focus:outline-none"
          />
        </div>
        <button
          onClick={handleChangePassword}
          disabled={profileLoading || !oldPassword || !newPassword}
          className="flex w-full items-center justify-center gap-1 rounded-sm border border-alert-yellow/30 bg-alert-yellow/5 px-2.5 py-1.5 text-[10px] font-bold text-alert-yellow transition-colors hover:bg-alert-yellow/10 disabled:opacity-40"
        >
          <Save className="h-3 w-3" />
          修改密码
        </button>
      </div>
    </div>
  );
}
