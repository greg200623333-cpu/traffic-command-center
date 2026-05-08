"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Key, Activity, FileText,
  Terminal, ChevronRight,
} from "lucide-react";
import ProfileDropdown from "./ProfileDropdown";

const MENU_ITEMS = [
  { id: "overview", label: "概览体验", href: "/console", icon: LayoutDashboard },
  { id: "keys", label: "API 密钥", href: "/console/keys", icon: Key },
  { id: "usage", label: "用量分析", href: "/console/usage", icon: Activity },
  { id: "docs", label: "开发文档", href: "/console/docs", icon: FileText },
];

function getInitials(name: string) {
  return name.slice(0, 2).toUpperCase();
}

interface ConsoleSidebarProps {
  username: string;
  operatorName: string;
  role: string;
  editName: string;
  onEditNameChange: (v: string) => void;
  onOperatorNameUpdated: (v: string) => void;
  showProfile: boolean;
  onToggleProfile: () => void;
  sidebarOpen: boolean;
  onCloseSidebar: () => void;
}

export default function ConsoleSidebar({
  username,
  operatorName,
  role,
  editName,
  onEditNameChange,
  onOperatorNameUpdated,
  showProfile,
  onToggleProfile,
  sidebarOpen,
  onCloseSidebar,
}: ConsoleSidebarProps) {
  const pathname = usePathname();

  return (
    <>
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-20 md:hidden"
          onClick={onCloseSidebar}
        />
      )}

      <aside
        className={`w-60 shrink-0 glass-sidebar flex flex-col fixed md:relative inset-y-0 left-0 z-30 transition-transform duration-300 ease-out ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="h-14 flex items-center gap-2.5 border-b border-white/5 px-4">
          <div className="flex h-7 w-7 items-center justify-center rounded-sm border border-radar-green/30 bg-radar-green/10 crt-glow">
            <Terminal className="h-3.5 w-3.5 text-radar-green" />
          </div>
          <span className="text-xs font-bold tracking-wider text-tactical-highlight">
            开发者控制台
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/console"
                ? pathname === "/console"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.id}
                href={item.href}
                className={`group flex items-center gap-2.5 rounded-sm px-3 py-2 text-xs font-medium transition-all ${
                  isActive
                    ? "bg-radar-green/10 text-radar-green border border-radar-green/20 tactical-text-glow-green"
                    : "text-tactical-text hover:bg-white/5 hover:text-tactical-highlight border border-transparent"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="flex-1">{item.label}</span>
                {isActive && (
                  <ChevronRight className="h-3 w-3 text-radar-green" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="px-3 pb-3">
          <button
            onClick={onToggleProfile}
            className={`w-full rounded-sm border px-3 py-2.5 text-left transition-all ${
              showProfile
                ? "border-radar-green/30 bg-radar-green/5"
                : "border-white/5 bg-white/[0.02] hover:border-white/10 hover:bg-white/[0.04]"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-tactical-border bg-[#0a0a0a] text-[10px] font-bold text-radar-green tracking-wider">
                {getInitials(operatorName)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[11px] font-medium text-tactical-highlight">
                    {username}
                  </span>
                  {role === "admin" && (
                    <span className="shrink-0 rounded-sm border border-radar-green/20 bg-radar-green/10 px-1 py-px text-[8px] text-radar-green">
                      ADMIN
                    </span>
                  )}
                </div>
                <div className="truncate text-[10px] text-tactical-text/60 font-mono">
                  {operatorName}
                </div>
              </div>
              <ChevronRight
                className={`h-3 w-3 shrink-0 text-tactical-text/30 transition-transform ${
                  showProfile ? "rotate-90 text-radar-green" : ""
                }`}
              />
            </div>
          </button>

          {showProfile && (
            <ProfileDropdown
              operatorName={operatorName}
              editName={editName}
              onEditNameChange={onEditNameChange}
              onOperatorNameUpdated={onOperatorNameUpdated}
            />
          )}
        </div>

        <div className="border-t border-white/5 px-4 py-3 text-[9px] text-tactical-text/30 font-mono">
          CONSOLE.VER 3.1.0 | DQN | Prophet | RL-625
        </div>
      </aside>
    </>
  );
}
