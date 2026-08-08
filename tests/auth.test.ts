import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import type { Pool, QueryResult } from "pg";

const queryMock = vi.fn<(...args: unknown[]) => Promise<QueryResult>>();

vi.mock("../models/db.js", () => ({
  getPool: (): Pool => ({ query: queryMock }) as unknown as Pool,
}));

const { createApp } = await import("../app.js");

const JWT_SECRET = process.env.JWT_SECRET ?? "test-secret";

function token(payload: Record<string, unknown>, expiresIn = "1h"): string {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: expiresIn as jwt.SignOptions["expiresIn"],
  });
}

const userToken = token({
  email: "user@example.com",
  device_id: "device-1",
  role: "user",
});
const adminToken = token({
  email: "admin@example.com",
  device_id: null,
  role: "admin",
});

const app = createApp();

function rows<T extends object>(value: T[]): QueryResult {
  return {
    rows: value,
    command: "SELECT",
    rowCount: value.length,
    oid: 0,
    fields: [],
  };
}

beforeEach(() => {
  queryMock.mockReset();
  queryMock.mockResolvedValue(rows([]));
});

describe("token validation", () => {
  it("rejects a missing token with 401", async () => {
    const res = await request(app).get("/api/users");
    expect(res.status).toBe(401);
    expect(queryMock).not.toHaveBeenCalled();
  });

  it("rejects a malformed authorization header with 401", async () => {
    const res = await request(app)
      .get("/api/users")
      .set("Authorization", `Token ${adminToken}`);
    expect(res.status).toBe(401);
  });

  it("rejects a token signed with the wrong secret with 401", async () => {
    const forged = jwt.sign({ email: "a@b.c", role: "admin" }, "wrong-secret");
    const res = await request(app)
      .get("/api/users")
      .set("Authorization", `Bearer ${forged}`);
    expect(res.status).toBe(401);
  });

  it("rejects an expired token with 401", async () => {
    const expired = token(
      { email: "admin@example.com", device_id: null, role: "admin" },
      "-1s",
    );
    const res = await request(app)
      .get("/api/users")
      .set("Authorization", `Bearer ${expired}`);
    expect(res.status).toBe(401);
  });

  it("keeps register and login public", async () => {
    const res = await request(app).post("/api/users/login").send({});
    expect(res.status).toBe(400);
  });
});

describe("role based access control", () => {
  it("denies a non-admin listing all users with 403", async () => {
    const res = await request(app)
      .get("/api/users")
      .set("Authorization", `Bearer ${userToken}`);
    expect(res.status).toBe(403);
    expect(queryMock).not.toHaveBeenCalled();
  });

  it("denies a non-admin creating a company with 403", async () => {
    const res = await request(app)
      .post("/api/company")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ company_name: "ACME" });
    expect(res.status).toBe(403);
  });

  it("denies a non-admin creating a device with 403", async () => {
    const res = await request(app)
      .post("/api/device")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ id: "device-2" });
    expect(res.status).toBe(403);
  });

  it("allows an admin to list users without leaking password hashes", async () => {
    queryMock.mockResolvedValue(
      rows([
        {
          id: 1,
          company_id: 1,
          firstname: "Ada",
          surname: "Lovelace",
          email: "ada@example.com",
          phonenumber: 123,
          device_id: "device-1",
          role: "user",
        },
      ]),
    );

    const res = await request(app)
      .get("/api/users")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toContain("password_hash");

    const sql = String(queryMock.mock.calls[0]?.[0]);
    expect(sql).not.toContain("*");
    expect(sql).not.toContain("password_hash");
  });
});

describe("device scoped access", () => {
  it("denies reading another device's latest data with 403", async () => {
    const res = await request(app)
      .get("/api/temp/device-2/latest-data")
      .set("Authorization", `Bearer ${userToken}`);
    expect(res.status).toBe(403);
    expect(queryMock).not.toHaveBeenCalled();
  });

  it("denies reading another device's trend with 403", async () => {
    const res = await request(app)
      .get("/api/gps/device-2/trend")
      .set("Authorization", `Bearer ${userToken}`);
    expect(res.status).toBe(403);
  });

  it("denies writing a reading for another device with 403", async () => {
    const res = await request(app)
      .post("/api/pulse")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ device_id: "device-2", pulse: 80 });
    expect(res.status).toBe(403);
    expect(queryMock).not.toHaveBeenCalled();
  });

  it("allows writing a reading for the caller's own device", async () => {
    queryMock.mockResolvedValue(
      rows([{ id: 1, device_id: "device-1", pulse: 80 }]),
    );

    const res = await request(app)
      .post("/api/pulse")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ device_id: "device-1", pulse: 80 });

    expect(res.status).toBe(201);
    expect(queryMock).toHaveBeenCalledTimes(1);
  });

  it("allows an admin to read any device", async () => {
    queryMock.mockResolvedValue(
      rows([
        {
          device_id: "device-2",
          latest_pulse: 70,
          latest_timestamp: new Date(),
        },
      ]),
    );

    const res = await request(app)
      .get("/api/pulse/device-2/latest-data")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
  });

  it("denies unauthenticated sensor listing with 401", async () => {
    const res = await request(app).get("/api/airQuality");
    expect(res.status).toBe(401);
  });
});
