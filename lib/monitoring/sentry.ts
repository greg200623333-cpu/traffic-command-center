export function initSentry(options?: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) {
    console.warn("[Sentry] DSN not configured, skipping initialization");
    return;
  }

  import("@sentry/nextjs")
    .then((Sentry) => {
      Sentry.init({
        dsn,
        environment: process.env.NEXT_PUBLIC_APP_ENV || "development",
        release: process.env.NEXT_PUBLIC_APP_VERSION || "unknown",
        tracesSampleRate: 0.1,
        replaysSessionSampleRate: 0.0,
        replaysOnErrorSampleRate: 1.0,
        ...options,
      });
    })
    .catch(() => {
      console.warn("[Sentry] Failed to load @sentry/nextjs");
    });
}

export async function captureException(error: unknown, context?: Record<string, unknown>): Promise<void> {
  if (typeof window === "undefined") {
    console.error("[Sentry Server]", error, context);
    return;
  }
  try {
    const Sentry = await import("@sentry/nextjs");
    if (context) Sentry.setContext("extra", context);
    Sentry.captureException(error);
  } catch {
    console.error("[Sentry Fallback]", error);
  }
}

export async function captureMessage(message: string, level: "info" | "warning" | "error" = "info"): Promise<void> {
  if (typeof window === "undefined") {
    console.log(`[Sentry Server ${level}]`, message);
    return;
  }
  try {
    const Sentry = await import("@sentry/nextjs");
    Sentry.captureMessage(message, level);
  } catch {
    console.log(`[Sentry Fallback ${level}]`, message);
  }
}
