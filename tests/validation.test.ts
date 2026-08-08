import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import { createApp } from "../app.js";
import type { ValidationErrorBody } from "../controllers/middleware/validate.js";

const app = createApp();

function asValidationError(body: unknown): ValidationErrorBody {
  return body as ValidationErrorBody;
}

function fields(body: unknown): string[] {
  return asValidationError(body).details.map((detail) => detail.field);
}

describe("validation error envelope", () => {
  it("returns 400 with field-level details", async () => {
    const response = await request(app).post("/api/temp").send({});

    expect(response.status).toBe(400);
    const body = asValidationError(response.body);
    expect(body.error).toBe("ValidationError");
    expect(body.message).toBe("Request validation failed");
    expect(body.details.length).toBeGreaterThan(0);
    expect(body.details[0]).toMatchObject({ source: "body" });
    expect(fields(response.body)).toEqual(
      expect.arrayContaining(["device_id", "temperature"]),
    );
  });
});

describe("sensor POST bodies", () => {
  it("rejects a missing device_id", async () => {
    const response = await request(app).post("/api/pulse").send({ pulse: 70 });

    expect(response.status).toBe(400);
    expect(fields(response.body)).toContain("device_id");
  });

  it("rejects a temperature that overflows DECIMAL(5,2)", async () => {
    const response = await request(app)
      .post("/api/temp")
      .send({ device_id: "device-1", temperature: 1000 });

    expect(response.status).toBe(400);
    expect(fields(response.body)).toContain("temperature");
  });

  it("rejects a temperature with more than 2 decimal places", async () => {
    const response = await request(app)
      .post("/api/temp")
      .send({ device_id: "device-1", temperature: 21.555 });

    expect(response.status).toBe(400);
    expect(asValidationError(response.body).details[0]?.message).toContain(
      "decimal places",
    );
  });

  it("rejects a non-integer pulse", async () => {
    const response = await request(app)
      .post("/api/pulse")
      .send({ device_id: "device-1", pulse: 70.5 });

    expect(response.status).toBe(400);
    expect(fields(response.body)).toContain("pulse");
  });

  it("rejects a sound level larger than a Postgres INT", async () => {
    const response = await request(app)
      .post("/api/sound")
      .send({ device_id: "device-1", sound: 2147483648 });

    expect(response.status).toBe(400);
    expect(fields(response.body)).toContain("sound");
  });

  it("rejects out-of-range coordinates", async () => {
    const response = await request(app)
      .post("/api/gps")
      .send({ device_id: "device-1", latitude: 91, longitude: -181 });

    expect(response.status).toBe(400);
    expect(fields(response.body)).toEqual(
      expect.arrayContaining(["latitude", "longitude"]),
    );
  });

  it("rejects an air quality value that overflows DECIMAL(9,2)", async () => {
    const response = await request(app)
      .post("/api/airQuality")
      .send({ device_id: "device-1", smoke: 10000000 });

    expect(response.status).toBe(400);
    expect(fields(response.body)).toContain("smoke");
  });

  it("rejects a non-numeric air quality value", async () => {
    const response = await request(app)
      .post("/api/airQuality")
      .send({ device_id: "device-1", co2: "high" });

    expect(response.status).toBe(400);
    expect(fields(response.body)).toContain("co2");
  });
});

describe(":id params", () => {
  it("returns 400 rather than 500 for a blank device id", async () => {
    const response = await request(app).get("/api/temp/%20/latest-data");

    expect(response.status).toBe(400);
    expect(fields(response.body)).toContain("id");
  });

  it("returns 400 for an over-long device id", async () => {
    const response = await request(app).get(
      `/api/pulse/${"d".repeat(151)}/trend`,
    );

    expect(response.status).toBe(400);
    expect(fields(response.body)).toContain("id");
  });
});

describe("company and device", () => {
  it("rejects an empty company_name", async () => {
    const response = await request(app)
      .post("/api/company")
      .send({ company_name: "   " });

    expect(response.status).toBe(400);
    expect(fields(response.body)).toContain("company_name");
  });

  it("rejects a device without an id", async () => {
    const response = await request(app).post("/api/device").send({});

    expect(response.status).toBe(400);
    expect(fields(response.body)).toContain("id");
  });
});

describe("users", () => {
  it("rejects registration without a password before hashing or querying", async () => {
    const hash = vi.spyOn(bcrypt, "hash");

    try {
      const response = await request(app)
        .post("/api/users/register")
        .send({ email: "user@example.com" });

      expect(response.status).toBe(400);
      expect(fields(response.body)).toContain("password");
      expect(hash).not.toHaveBeenCalled();
    } finally {
      hash.mockRestore();
    }
  });

  it("rejects an invalid email", async () => {
    const response = await request(app)
      .post("/api/users/register")
      .send({ email: "not-an-email", password: "supersecret" });

    expect(response.status).toBe(400);
    expect(fields(response.body)).toContain("email");
  });

  it("rejects a too-short password", async () => {
    const response = await request(app)
      .post("/api/users/register")
      .send({ email: "user@example.com", password: "short" });

    expect(response.status).toBe(400);
    expect(fields(response.body)).toContain("password");
  });

  it("rejects an unknown role", async () => {
    const response = await request(app).post("/api/users/register").send({
      email: "user@example.com",
      password: "supersecret",
      role: "superuser",
    });

    expect(response.status).toBe(400);
    expect(fields(response.body)).toContain("role");
  });

  it("rejects a login without credentials", async () => {
    const response = await request(app).post("/api/users/login").send({});

    expect(response.status).toBe(400);
    expect(fields(response.body)).toEqual(
      expect.arrayContaining(["email", "password"]),
    );
  });
});
