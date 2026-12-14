import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // `server-only` throws outside React Server Components; tests run server code directly.
      "server-only": path.resolve(import.meta.dirname, "tests/stubs/empty.ts"),
    },
  },
  test: { include: ["tests/{unit,integration}/**/*.test.ts"], globalSetup: ["tests/global-setup.ts"], fileParallelism: false, testTimeout: 30_000, hookTimeout: 120_000 },
});
