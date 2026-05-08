
export const CONFIG = {
  jwt: {
    algorithm: "HS256" as const,
    expiresIn: process.env.JWT_EXPIRES_IN || "15d",
  },

  bcrypt: {
    rounds: parseInt(process.env.BCRYPT_ROUNDS || "12", 10),
  },

  rateLimit: {
    ipPerMinute: parseInt(process.env.RATE_LIMIT_IP || "60", 10),
    apiKeyPerMinute: parseInt(process.env.RATE_LIMIT_API_KEY || "30", 10),
    visionPerMinute: parseInt(process.env.RATE_LIMIT_VISION || "10", 10),
  },

  offline: {
    maxQueueSize: parseInt(process.env.OFFLINE_QUEUE_SIZE || "1000", 10),
    flushCooldownMs: parseInt(process.env.OFFLINE_FLUSH_MS || "30000", 10),
  },

  algorithm: {
    timeoutMs: parseInt(process.env.ALGO_TIMEOUT_MS || "30000", 10),
    lostTimePerPhase: parseInt(process.env.LOST_TIME_PER_PHASE || "3", 10),
    yellowTime: parseInt(process.env.YELLOW_TIME || "3", 10),
    redClearTime: parseInt(process.env.RED_CLEAR_TIME || "2", 10),
    minCycle: parseInt(process.env.MIN_CYCLE || "60", 10),
    maxCycle: parseInt(process.env.MAX_CYCLE || "180", 10),
  },

  image: {
    maxSizeBytes: 10 * 1024 * 1024, // 10MB
    allowedExtensions: ["jpg", "jpeg", "png", "webp"] as string[],
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"] as string[],
  },

  password: {
    minLength: 8,
    requireMixedCase: true,
    requireNumbers: true,
  },

  severity: {
    labelMap: {
      critical: { label: "严重", color: "#ff3366", weight: 1.0 },
      major: { label: "主要", color: "#ffcc00", weight: 0.7 },
      moderate: { label: "中等", color: "#ffaa00", weight: 0.4 },
      minor: { label: "轻微", color: "#00ccff", weight: 0.1 },
    },
  } as const,
} as const;
