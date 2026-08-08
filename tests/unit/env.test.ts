import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const originalEnv = { ...process.env };

/** Loads a fresh `config/env.ts`, with dotenv stubbed so no `.env` file leaks in. */
async function importEnvModule() {
  vi.resetModules();
  vi.doMock("dotenv", () => ({
    default: { config: () => ({ parsed: {} }) },
    config: () => ({ parsed: {} }),
  }));
  return import("../../config/env.js");
}

async function loadConfig() {
  const { getConfig } = await importEnvModule();
  return getConfig();
}

describe("getConfig", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("reads the required and optional variables", async () => {
    process.env.CONNECTION_STRING = "postgres://user:pass@localhost:5432/db";
    process.env.JWT_SECRET = "secret";
    process.env.PORT = "1234";
    process.env.JWT_EXPIRES_IN = "2h";

    const config = await loadConfig();

    expect(config).toEqual({
      port: 1234,
      connectionString: "postgres://user:pass@localhost:5432/db",
      jwtSecret: "secret",
      jwtExpiresIn: "2h",
    });
  });

  it("falls back to port 8000 and a one hour token lifetime", async () => {
    process.env.CONNECTION_STRING = "postgres://localhost:5432/db";
    process.env.JWT_SECRET = "secret";
    delete process.env.PORT;
    delete process.env.JWT_EXPIRES_IN;

    const config = await loadConfig();

    expect(config.port).toBe(8000);
    expect(config.jwtExpiresIn).toBe("1h");
  });

  it("throws when CONNECTION_STRING is missing", async () => {
    delete process.env.CONNECTION_STRING;
    process.env.JWT_SECRET = "secret";

    await expect(loadConfig()).rejects.toThrow(
      "Missing required environment variable: CONNECTION_STRING",
    );
  });

  it("throws when JWT_SECRET is missing", async () => {
    process.env.CONNECTION_STRING = "postgres://localhost:5432/db";
    delete process.env.JWT_SECRET;

    await expect(loadConfig()).rejects.toThrow(
      "Missing required environment variable: JWT_SECRET",
    );
  });

  it("caches the configuration after the first call", async () => {
    process.env.CONNECTION_STRING = "postgres://localhost:5432/db";
    process.env.JWT_SECRET = "secret";

    const { getConfig } = await importEnvModule();
    const first = getConfig();
    process.env.JWT_SECRET = "changed";

    expect(getConfig()).toBe(first);
    expect(getConfig().jwtSecret).toBe("secret");
  });
});
