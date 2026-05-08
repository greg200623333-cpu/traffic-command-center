"use client";

import { useEffect } from "react";
import { captureException } from "@/lib/monitoring/sentry";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    captureException(error, {
      component: "global-error-boundary",
      digest: error.digest,
    });
  }, [error]);

  return (
    <html lang="zh-CN" className="dark">
      <body className="min-h-screen bg-black text-tactical-highlight antialiased font-mono flex items-center justify-center">
        <div className="text-center space-y-6 p-8">
          <div className="text-radar-green text-6xl font-bold">!</div>
          <h1 className="text-xl font-bold tracking-wider">系统异常</h1>
          <p className="text-sm text-tactical-text/50 max-w-md">
            {error.message || "指挥中心遇到严重错误，请尝试恢复。"}
          </p>
          {error.digest && (
            <p className="text-[10px] text-tactical-text/30 font-mono">
              ID: {error.digest}
            </p>
          )}
          <button
            onClick={reset}
            className="px-6 py-2 rounded-lg border border-radar-green/20 bg-radar-green/10 text-radar-green text-sm font-bold hover:bg-radar-green/20 transition-all"
          >
            重试
          </button>
        </div>
      </body>
    </html>
  );
}
