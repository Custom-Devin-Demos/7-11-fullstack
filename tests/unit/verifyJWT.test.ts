import { describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import { getConfig } from "../../config/env.js";
import verifyJWT from "../../controllers/middleware/verifyJWT.js";
import { mockRequest, mockResponse } from "../helpers/httpMocks.js";

interface RunResult {
  statusCode: number | undefined;
  body: unknown;
  nextCalled: boolean;
  user: unknown;
}

async function run(headers: Record<string, string>): Promise<RunResult> {
  const req = mockRequest({ headers });
  const captured = mockResponse();
  const next = vi.fn();

  verifyJWT(req, captured.res, next);

  await vi.waitFor(() => {
    if (next.mock.calls.length === 0 && captured.statusCode === undefined) {
      throw new Error("middleware has not settled yet");
    }
  });

  return {
    statusCode: captured.statusCode,
    body: captured.body,
    nextCalled: next.mock.calls.length > 0,
    user: req.user,
  };
}

describe("verifyJWT", () => {
  it("passes a valid token through and attaches the payload", async () => {
    const token = jwt.sign(
      { email: "a@b.c", device_id: "d1", role: "admin" },
      getConfig().jwtSecret,
      { expiresIn: "1h" },
    );

    const result = await run({ authorization: `Bearer ${token}` });

    expect(result.nextCalled).toBe(true);
    expect(result.statusCode).toBeUndefined();
    expect(result.user).toMatchObject({
      email: "a@b.c",
      device_id: "d1",
      role: "admin",
    });
  });

  it("returns 401 when the Authorization header is missing", async () => {
    const result = await run({});

    expect(result.statusCode).toBe(401);
    expect(result.body).toEqual({ error: "JWT token is missing." });
    expect(result.nextCalled).toBe(false);
  });

  it("returns 401 when the header has no token part", async () => {
    const result = await run({ authorization: "Bearer" });

    expect(result.statusCode).toBe(401);
    expect(result.nextCalled).toBe(false);
  });

  it("returns 403 for a malformed token", async () => {
    const result = await run({ authorization: "Bearer nonsense" });

    expect(result.statusCode).toBe(403);
    expect(result.body).toEqual({
      error: "JWT token is invalid or has expired.",
    });
    expect(result.nextCalled).toBe(false);
  });

  it("returns 403 for an expired token", async () => {
    const token = jwt.sign({ email: "a@b.c" }, getConfig().jwtSecret, {
      expiresIn: "-10s",
    });

    const result = await run({ authorization: `Bearer ${token}` });

    expect(result.statusCode).toBe(403);
    expect(result.nextCalled).toBe(false);
  });

  it("returns 403 for a token signed with a different secret", async () => {
    const token = jwt.sign({ email: "a@b.c" }, "some-other-secret", {
      expiresIn: "1h",
    });

    const result = await run({ authorization: `Bearer ${token}` });

    expect(result.statusCode).toBe(403);
    expect(result.nextCalled).toBe(false);
  });
});
