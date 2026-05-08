import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    environment: "node",
    include: ["**/*.test.ts"],
    env: {
      JWT_SECRET: "test-jwt-secret-at-least-32-chars-long-for-vitest",
      NODE_ENV: "development",
    },
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      exclude: ["node_modules/", ".next/"],
    },
  },
});
