import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/setup/globalSetup.ts"],
    setupFiles: ["tests/setup/testEnv.ts"],
    // The suite shares one Postgres database and truncates between tests, so
    // test files must not run concurrently.
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 30000,
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary", "lcov"],
      include: [
        "api/**/*.ts",
        "app.ts",
        "config/**/*.ts",
        "controllers/**/*.ts",
        "models/**/*.ts",
        "repositories/**/*.ts",
        "services/**/*.ts",
      ],
      exclude: ["types/**", "docs/**", "dist/**"],
    },
  },
});
