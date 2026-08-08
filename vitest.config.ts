import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    env: {
      // The app factory only needs these to exist; validation tests never
      // reach the database.
      CONNECTION_STRING:
        process.env.CONNECTION_STRING ??
        "postgres://postgres:postgres@localhost:5432/postgres",
      JWT_SECRET: process.env.JWT_SECRET ?? "test-secret",
    },
  },
});
