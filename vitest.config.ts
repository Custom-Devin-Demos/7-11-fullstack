import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    env: {
      CONNECTION_STRING:
        process.env.CONNECTION_STRING ??
        "postgresql://localhost:5432/test?sslmode=disable",
      JWT_SECRET: process.env.JWT_SECRET ?? "test-secret",
    },
  },
});
