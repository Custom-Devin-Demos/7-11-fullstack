import { afterAll, beforeEach } from "vitest";
import type { Express } from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import type TestAgent from "supertest/lib/agent.js";
import { createApp } from "../../app.js";
import { getConfig } from "../../config/env.js";
import type { AuthPayload } from "../../types/http.js";
import { closeTestPool, truncateAll } from "./db.js";

export function buildApp(): Express {
  return createApp();
}

/**
 * Builds the app once per test file, truncates the test database before every
 * test and closes the pool when the file is done.
 */
export function useTestApp(): () => TestAgent<request.Test> {
  const app = buildApp();

  beforeEach(async () => {
    await truncateAll();
  });

  afterAll(async () => {
    await closeTestPool();
  });

  return () => request(app);
}

export function signToken(
  payload: AuthPayload = { email: "user@example.com", device_id: null },
  options: jwt.SignOptions = {},
): string {
  return jwt.sign(payload, getConfig().jwtSecret, {
    expiresIn: "1h",
    ...options,
  });
}

export function authHeader(token: string): string {
  return `Bearer ${token}`;
}
