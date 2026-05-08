"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LogOut,
  ChevronRight,
  ArrowLeft,
  Shield,
  Menu,
} from "lucide-react";
import ConsoleSidebar from "./_components/ConsoleSidebar";

interface ConsoleClientLayoutProps {
  children: React.ReactNode;
  username: string;
  operatorName: string;
  role: string;
}

export default function ConsoleClientLayout({
  children,
  username,
  operatorName: initialOperatorName,
  role,
}: ConsoleClientLayoutProps) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [operatorName, setOperatorName] = useState(initialOperatorName);
  const [editName, setEditName] = useState(initialOperatorName);

  const handleLogout = useCallback(async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/demo-logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch {
      setLoggingOut(false);
    }
  }, [router]);

  return (
    <div className="min-h-screen bg-tactical-radial flex relative overflow-hidden">

      <div className="absolute inset-0 scan-grid opacity-20 pointer-events-none" />
      <div className="absolute inset-0 crosshair-overlay opacity-10 pointer-events-none" />

      <ConsoleSidebar
        username={username}
        operatorName={operatorName}
        role={role}
        editName={editName}
        onEditNameChange={setEditName}
        onOperatorNameUpdated={setOperatorName}
        showProfile={showProfile}
        onToggleProfile={() => setShowProfile((v) => !v)}
        sidebarOpen={sidebarOpen}
        onCloseSidebar={() => setSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 relative z-10">

        <header className="h-14 flex items-center justify-between glass-nav px-6">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSidebarOpen((v) => !v)}
              className="md:hidden flex items-center justify-center h-8 w-8 rounded-sm border border-tactical-border bg-tactical-panel/40 text-tactical-text hover:border-radar-green/30 hover:text-radar-green transition-colors"
              aria-label="切换菜单"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-tactical-text/60">
              <span className="text-tactical-text/30">当前会话</span>
              <ChevronRight className="h-3 w-3" />
              <span className="font-mono text-tactical-highlight">{username}</span>
              <span className="text-tactical-text/30">·</span>
              <span className="font-mono text-radar-green/80">{operatorName}</span>
              {role === "admin" && (
                <span className="flex items-center gap-1 rounded-sm border border-radar-green/20 bg-radar-green/10 px-1 py-0.5 text-[9px] text-radar-green">
                  <Shield className="h-2.5 w-2.5" />
                  ADMIN
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/command"
              className="flex items-center gap-1.5 rounded-sm border border-tactical-border bg-tactical-panel/50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-tactical-text transition-colors hover:border-alert-yellow/40 hover:text-alert-yellow"
            >
              <ArrowLeft className="h-3 w-3" />
              返回全局态势推演
            </Link>
            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="flex items-center gap-1.5 rounded-sm border border-danger-red/30 bg-danger-red/5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-danger-red transition-colors hover:bg-danger-red/10"
            >
              <LogOut className="h-3 w-3" />
              {loggingOut ? "退出中..." : "退出登录"}
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-auto p-6 scrollbar-tactical">
          {children}
        </main>
      </div>
    </div>
  );
}
