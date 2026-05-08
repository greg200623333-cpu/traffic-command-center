
const isDev = process.env.NODE_ENV === "development";

export const logger = {
  error(context: string, err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[ERROR] ${context}: ${msg}`);
    // TODO: Sentry.captureException(err, { tags: { context } });
  },

  warn(context: string, detail?: string) {
    if (isDev) console.warn(`[WARN] ${context}${detail ? `: ${detail}` : ""}`);
  },

  info(context: string, detail?: string) {
    if (isDev) console.log(`[INFO] ${context}${detail ? `: ${detail}` : ""}`);
  },
};

export function catchLog<T>(context: string, fallback: T): (err: unknown) => T {
  return (err: unknown) => {
    logger.error(context, err);
    return fallback;
  };
}
