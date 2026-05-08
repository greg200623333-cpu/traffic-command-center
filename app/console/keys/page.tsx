"use client";

import { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  ChevronRight,
  Key,
  Copy,
  Trash2,
  Plus,
  Check,
  Shield,
  ShieldOff,
  Radio,
  X,
  AlertTriangle,
  EyeOff,
  Zap,
  BrainCircuit,
} from "lucide-react";

interface ApiKeyItem {
  id: string;
  key: string;
  agency_name: string;
  status: "active" | "revoked";
  engine_scope?: "turbo" | "pro";
  created_at: string;
}

function maskKey(key: string): string {
  if (key.length <= 12) return "****" + key.slice(-4);
  return key.slice(0, 8) + "..." + key.slice(-4);
}

function UsagePlaceholder() {
  return (
    <span className="text-[10px] text-tactical-text/30 font-mono">&mdash;</span>
  );
}

type ModalPhase = "form" | "success";

function CreateKeyModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [phase, setPhase] = useState<ModalPhase>("form");
  const [agencyName, setAgencyName] = useState("");
  const [engineScope, setEngineScope] = useState<"turbo" | "pro">("turbo");
  const [newKey, setNewKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const reset = useCallback(() => {
    setPhase("form");
    setAgencyName("");
    setEngineScope("turbo");
    setNewKey(null);
    setLoading(false);
    setError(null);
    setCopied(false);
  }, []);

  const handleClose = useCallback(() => {
    reset();
    onClose();
  }, [onClose, reset]);

  const handleSubmit = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/console/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agency_name: agencyName || undefined,
          engine_scope: engineScope,
        }),
      });
      if (res.status === 401) {
        setError("未登录，无法创建 API 密钥");
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "创建失败");
        return;
      }
      setNewKey(json.key.key);
      setPhase("success");
      onCreated();
    } catch {
      setError("网络异常，请稍后重试");
    } finally {
      setLoading(false);
    }
  }, [agencyName, engineScope, onCreated]);

  const handleCopyAndClose = useCallback(async () => {
    if (newKey) {
      try {
        await navigator.clipboard.writeText(newKey);
        setCopied(true);
        setTimeout(() => handleClose(), 600);
      } catch {
        handleClose();
      }
    }
  }, [newKey, handleClose]);

  if (!open) return null;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >

          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={phase === "form" ? handleClose : undefined}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 20 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-md rounded-xl border border-white/10 bg-neutral-950/95 backdrop-blur-xl shadow-2xl shadow-black/50 overflow-hidden"
          >

            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-radar-green/30 to-transparent" />

            {phase === "form" ? (
              
              <div className="p-6">
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-sm border border-radar-green/30 bg-radar-green/10">
                      <Key className="h-4 w-4 text-radar-green" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-tactical-highlight">
                        签发战术 API 密钥
                      </h3>
                      <p className="text-[10px] text-tactical-text/50 font-mono uppercase tracking-wider">
                        Create API Key
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={handleClose}
                    className="flex h-7 w-7 items-center justify-center rounded-sm border border-tactical-border/40 text-tactical-text/40 hover:border-danger-red/30 hover:text-danger-red transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <label htmlFor="agency-name" className="block text-[10px] uppercase tracking-wider text-tactical-text/50 mb-1.5">
                      密钥用途 / 绑定机构
                    </label>
                    <input
                      id="agency-name"
                      name="agency_name"
                      type="text"
                      value={agencyName}
                      onChange={(e) => setAgencyName(e.target.value)}
                      placeholder="例如：朝阳区大望路边缘盒子"
                      className="w-full rounded-sm border border-tactical-border bg-[#0a0a0a]/60 px-3 py-2 text-xs text-tactical-highlight placeholder:text-tactical-text/30 focus:border-alert-yellow/60 focus:outline-none transition-all focus:shadow-[0_0_10px_rgba(255,204,0,0.12)]"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !loading) handleSubmit();
                      }}
                    />
                    <p className="mt-1 text-[9px] text-tactical-text/40">
                      用于标识密钥调用方，便于后续审计与用量追踪。
                    </p>
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-tactical-text/50 mb-2">
                      授权引擎层级 · Engine Scope
                    </label>
                    <div className="grid grid-cols-2 gap-2">

                      <button
                        type="button"
                        onClick={() => setEngineScope("turbo")}
                        className={`flex flex-col items-center gap-1.5 rounded-sm border px-3 py-3 text-[10px] font-bold transition-all ${
                          engineScope === "turbo"
                            ? "border-radar-green/50 bg-radar-green/10 text-radar-green shadow-[0_0_8px_rgba(0,255,136,0.06)]"
                            : "border-tactical-border/40 bg-transparent text-tactical-text/30 hover:border-radar-green/20 hover:text-tactical-text/60"
                        }`}
                      >
                        <span className="text-sm">⚡</span>
                        <span className="uppercase tracking-wider">Vision-Turbo</span>
                        <span className="text-[8px] opacity-50">适合海量路口监控轮询</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setEngineScope("pro")}
                        className={`flex flex-col items-center gap-1.5 rounded-sm border px-3 py-3 text-[10px] font-bold transition-all ${
                          engineScope === "pro"
                            ? "border-alert-yellow/50 bg-alert-yellow/10 text-alert-yellow shadow-[0_0_8px_rgba(255,204,0,0.06)]"
                            : "border-tactical-border/40 bg-transparent text-tactical-text/30 hover:border-alert-yellow/20 hover:text-tactical-text/60"
                        }`}
                      >
                        <span className="text-sm">🧠</span>
                        <span className="uppercase tracking-wider">Vision-Pro</span>
                        <span className="text-[8px] opacity-50">支持复杂 EXIF 与次生灾害推演</span>
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div className="flex items-center gap-2 rounded-sm border border-danger-red/30 bg-danger-red/10 px-3 py-2 text-xs text-danger-red">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      {error}
                    </div>
                  )}
                </div>

                <div className="mt-6 flex items-center justify-end gap-3">
                  <button
                    onClick={handleClose}
                    disabled={loading}
                    className="rounded-sm border border-tactical-border bg-transparent px-4 py-2 text-xs font-bold uppercase tracking-wider text-tactical-text/60 transition-colors hover:border-white/20 hover:text-tactical-highlight disabled:opacity-40"
                  >
                    取消
                  </button>
                  <button
                    onClick={handleSubmit}
                    disabled={loading}
                    className="flex items-center gap-1.5 rounded-sm border border-radar-green/40 bg-radar-green/10 px-5 py-2 text-xs font-bold uppercase tracking-wider text-radar-green transition-all hover:bg-radar-green/20 tactical-text-glow-green disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {loading ? "签发中..." : "确认签发"}
                  </button>
                </div>
              </div>
            ) : (
              
              <div className="p-6">
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-sm border border-alert-yellow/30 bg-alert-yellow/10">
                      <Check className="h-4 w-4 text-alert-yellow" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-alert-yellow">
                        密钥已生成
                      </h3>
                      <p className="text-[10px] text-tactical-text/50 font-mono uppercase tracking-wider">
                        Burn After Reading
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 rounded-sm border border-danger-red/20 bg-danger-red/5 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-danger-red">
                    <EyeOff className="h-2.5 w-2.5" />
                    阅后即焚
                  </div>
                </div>

                <div className="rounded-sm border border-alert-yellow/20 bg-alert-yellow/5 p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] uppercase tracking-wider text-tactical-text/50">
                      API Key
                    </span>
                    <button
                      onClick={() => {
                        if (newKey) {
                          navigator.clipboard.writeText(newKey);
                          setCopied(true);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-sm border border-tactical-border bg-tactical-panel px-2 py-1 text-[10px] text-tactical-text transition-colors hover:border-radar-green/30 hover:text-radar-green"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3 w-3 text-radar-green" />
                          已复制
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          复制
                        </>
                      )}
                    </button>
                  </div>
                  <div className="font-mono text-sm text-tactical-highlight break-all leading-relaxed select-all bg-[#0a0a0a]/80 rounded-sm px-3 py-2 border border-tactical-border/40">
                    {newKey}
                  </div>
                </div>

                <div className="mt-4 rounded-sm border border-danger-red/30 bg-danger-red/5 p-3">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-danger-red shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-bold text-danger-red mb-1">
                        请立即复制您的 API 密钥
                      </p>
                      <p className="text-[10px] text-danger-red/80 leading-relaxed">
                        出于安全原因，关闭此弹窗后，完整密钥将<b>永远不再显示</b>。请将密钥妥善保管在加密的密钥管理工具中。
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-6">
                  <button
                    onClick={handleCopyAndClose}
                    className={`flex w-full items-center justify-center gap-2 rounded-sm border px-5 py-2.5 text-sm font-bold uppercase tracking-wider transition-all ${
                      copied
                        ? "border-radar-green/40 bg-radar-green/10 text-radar-green"
                        : "border-alert-yellow/40 bg-alert-yellow/10 text-alert-yellow hover:bg-alert-yellow/20"
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="h-4 w-4" />
                        已复制，即将关闭
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        一键复制并关闭
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function KeysPage() {
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [revokingIds, setRevokingIds] = useState<Set<string>>(new Set());
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());

  const fetchKeys = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/console/keys");
      const json = await res.json();
      setKeys(json.keys ?? []);
    } catch (err) {
      console.error("[Keys] 加载失败:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchKeys();
  }, [fetchKeys]);

  const handleRevoke = useCallback(
    async (targetKey: string, targetId: string) => {
      if (!window.confirm("确定要永久销毁该密钥吗？撤销后相关服务将立即失去接入能力，且无法恢复。")) {
        return;
      }

      const snapshot = [...keys];
      setKeys((prev) => prev.filter((k) => k.id !== targetId));
      setRevokingIds((prev) => new Set(prev).add(targetId));

      try {
        const res = await fetch(
          `/api/console/keys?key=${encodeURIComponent(targetKey)}`,
          { method: "DELETE" }
        );
        if (!res.ok) {
          setKeys(snapshot);
          console.error("[Keys] 撤销 API 失败，已回滚");
        }
      } catch (err) {
        setKeys(snapshot);
        console.error("[Keys] 撤销网络异常:", err);
      } finally {
        setRevokingIds((prev) => {
          const next = new Set(prev);
          next.delete(targetId);
          return next;
        });
      }
    },
    [keys]
  );

  const handleDelete = useCallback(
    async (targetKey: string, targetId: string) => {
      if (!window.confirm("确定要从数据库中永久删除该密钥吗？此操作不可逆。")) {
        return;
      }

      const snapshot = [...keys];
      setKeys((prev) => prev.filter((k) => k.id !== targetId));
      setDeletingIds((prev) => new Set(prev).add(targetId));

      try {
        const res = await fetch(
          `/api/console/keys?key=${encodeURIComponent(targetKey)}&permanent=true`,
          { method: "DELETE" }
        );
        if (!res.ok) {
          setKeys(snapshot);
          console.error("[Keys] 永久删除 API 失败，已回滚");
        }
      } catch (err) {
        setKeys(snapshot);
        console.error("[Keys] 删除网络异常:", err);
      } finally {
        setDeletingIds((prev) => {
          const next = new Set(prev);
          next.delete(targetId);
          return next;
        });
      }
    },
    [keys]
  );

  const handleCopy = async (key: string, id: string) => {
    try {
      await navigator.clipboard.writeText(key);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
    }
  };

  const handleCloseModal = useCallback(() => {
    setShowModal(false);
    fetchKeys();
  }, [fetchKeys]);

  return (
    <div className="space-y-6">

      <div className="flex items-center gap-2 text-xs text-tactical-text">
        <LayoutDashboard className="h-3 w-3" />
        <span className="uppercase tracking-wider">开发者控制台</span>
        <ChevronRight className="h-3 w-3" />
        <span className="font-bold text-tactical-highlight tracking-wider">
          API 密钥
        </span>
      </div>

      <div className="tactical-panel corner-accent p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="text-xs font-bold text-tactical-highlight mb-0.5">
              战术 API 密钥签发
            </h3>
            <p className="text-[10px] text-tactical-text/50">
              为第三方交通管理平台、边缘网关或授权移动端生成接入凭证
            </p>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center justify-center gap-1.5 rounded-sm border border-radar-green/40 bg-radar-green/10 px-4 py-2 text-xs font-bold uppercase tracking-wider text-radar-green transition-all hover:bg-radar-green/20 tactical-text-glow-green crt-glow"
          >
            <Plus className="h-3.5 w-3.5" />
            签发新密钥
          </button>
        </div>
      </div>

      <div className="tactical-panel corner-accent overflow-hidden">
        <div className="border-b border-tactical-border/60 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Key className="h-4 w-4 text-radar-green" />
            <span className="text-xs font-bold uppercase tracking-widest text-radar-green">
              密钥仓库
            </span>
          </div>
          <span className="text-[10px] text-tactical-text/50 font-mono">
            共 {keys.length} 条记录
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-tactical-panel/50 text-tactical-text/60">
              <tr>
                <th className="px-4 py-2.5 font-medium uppercase tracking-wider">
                  密钥
                </th>
                <th className="px-4 py-2.5 font-medium uppercase tracking-wider">
                  机构名称
                </th>
                <th className="px-4 py-2.5 font-medium uppercase tracking-wider">
                  状态
                </th>
                <th className="px-4 py-2.5 font-medium uppercase tracking-wider">
                  引擎层级
                </th>
                <th className="px-4 py-2.5 font-medium uppercase tracking-wider">
                  调用态势
                </th>
                <th className="px-4 py-2.5 font-medium uppercase tracking-wider">
                  创建时间
                </th>
                <th className="px-4 py-2.5 font-medium uppercase tracking-wider text-right">
                  操作
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-tactical-border/40">
              {loading && keys.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-tactical-text/40"
                  >
                    加载中...
                  </td>
                </tr>
              )}
              <AnimatePresence mode="popLayout">
                {keys.map((item) => {
                  const isRevoking = revokingIds.has(item.id);
                  const isDeleting = deletingIds.has(item.id);
                  return (
                    <motion.tr
                      key={item.id}
                      layout
                      initial={{ opacity: 1, height: "auto", scale: 1 }}
                      exit={{ opacity: 0, height: 0, scale: 0.95 }}
                      transition={{
                        opacity: { duration: 0.25 },
                        height: { duration: 0.3, ease: [0.22, 1, 0.36, 1] },
                        scale: { duration: 0.2 },
                      }}
                      className="tactical-row-hover overflow-hidden"
                    >
                      <td className="px-4 py-3 font-mono text-tactical-highlight">
                        <div className="flex items-center gap-2">
                          <Radio className="h-3 w-3 text-tactical-text/30" />
                          {maskKey(item.key)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-tactical-text">
                        {item.agency_name}
                      </td>
                      <td className="px-4 py-3">
                        {item.status === "active" ? (
                          <span className="inline-flex items-center gap-1 rounded-sm border border-radar-green/30 bg-radar-green/5 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-radar-green">
                            <Shield className="h-2.5 w-2.5" />
                            有效
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-sm border border-tactical-border bg-tactical-panel px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-tactical-text/50">
                            <ShieldOff className="h-2.5 w-2.5" />
                            已撤销
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {item.engine_scope === "turbo" ? (
                          <span className="inline-flex items-center gap-1 rounded-sm border border-radar-green/30 bg-radar-green/5 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-radar-green">
                            <Zap className="h-2.5 w-2.5" />
                            TURBO
                          </span>
                        ) : item.engine_scope === "pro" ? (
                          <span className="inline-flex items-center gap-1 rounded-sm border border-alert-yellow/30 bg-alert-yellow/5 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-alert-yellow">
                            <BrainCircuit className="h-2.5 w-2.5" />
                            PRO
                          </span>
                        ) : (
                          <span className="text-[10px] text-tactical-text/25 font-mono">&mdash;</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <UsagePlaceholder />
                      </td>
                      <td className="px-4 py-3 text-tactical-text/60 font-mono">
                        {new Date(item.created_at).toLocaleString("zh-CN")}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleCopy(item.key, item.id)}
                            className="inline-flex items-center gap-1 rounded-sm border border-tactical-border bg-tactical-panel px-2 py-1 text-[10px] text-tactical-text transition-colors hover:border-radar-green/30 hover:text-radar-green"
                            title="复制完整密钥"
                          >
                            {copiedId === item.id ? (
                              <>
                                <Check className="h-3 w-3 text-radar-green" />
                                已复制
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                复制
                              </>
                            )}
                          </button>
                          {item.status === "active" ? (
                            <button
                              onClick={() => handleRevoke(item.key, item.id)}
                              disabled={isRevoking}
                              className="inline-flex items-center gap-1 rounded-sm border border-danger-red/30 bg-danger-red/5 px-2 py-1 text-[10px] text-danger-red transition-colors hover:bg-danger-red/10 disabled:opacity-40"
                              title="撤销密钥"
                            >
                              <Trash2 className="h-3 w-3" />
                              {isRevoking ? "撤销中..." : "撤销"}
                            </button>
                          ) : (
                            <button
                              onClick={() => handleDelete(item.key, item.id)}
                              disabled={isDeleting}
                              className="inline-flex items-center gap-1 rounded-sm border border-tactical-border/50 bg-tactical-panel/30 px-2 py-1 text-[10px] text-tactical-text/40 transition-colors hover:border-danger-red/30 hover:text-danger-red hover:bg-danger-red/5 disabled:opacity-30"
                              title="永久删除"
                            >
                              <Trash2 className="h-3 w-3" />
                              {isDeleting ? "删除中..." : "删除"}
                            </button>
                          )}
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
              </AnimatePresence>
              {!loading && keys.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-tactical-text/40"
                  >
                    暂无 API 密钥，点击上方按钮生成
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CreateKeyModal
        open={showModal}
        onClose={handleCloseModal}
        onCreated={fetchKeys}
      />
    </div>
  );
}
