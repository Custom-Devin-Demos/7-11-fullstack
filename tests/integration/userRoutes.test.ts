import { describe, expect, it } from "vitest";
import { authHeader, signToken, useTestApp } from "../helpers/app.js";
import { seedCompany, seedDevice } from "../helpers/db.js";

const agent = useTestApp();

const EMAIL = "tester@example.com";
const PASSWORD = "s3cret-password";

interface RegisterOptions {
  email?: string;
  password?: string;
  phonenumber?: number;
  withDevice?: boolean;
}

async function register(options: RegisterOptions = {}): Promise<string | null> {
  const company = await seedCompany();
  const deviceId =
    options.withDevice === false ? null : (await seedDevice("user-device")).id;

  const response = await agent()
    .post("/api/users/register")
    .send({
      company_id: company.id,
      firstname: "Test",
      surname: "User",
      password: options.password ?? PASSWORD,
      email: options.email ?? EMAIL,
      phonenumber: options.phonenumber ?? 700123456,
      device_id: deviceId,
    });

  expect(response.status).toBe(201);
  return deviceId;
}

describe("user routes", () => {
  it("GET /api/users returns an empty list initially", async () => {
    const response = await agent().get("/api/users");

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("registers, logs in and reaches the protected route", async () => {
    const deviceId = await register();

    const login = await agent()
      .post("/api/users/login")
      .send({ email: EMAIL, password: PASSWORD });

    expect(login.status).toBe(200);
    const body = login.body as { token: string; device_id: string | null };
    expect(body.token).toBeTypeOf("string");
    expect(body.device_id).toBe(deviceId);

    const protectedResponse = await agent()
      .get("/api/users/protected")
      .set("Authorization", authHeader(body.token));

    expect(protectedResponse.status).toBe(200);
    expect(protectedResponse.body).toMatchObject({
      user: { email: EMAIL, device_id: deviceId, role: "user" },
    });
  });

  it("stores a hash instead of the plaintext password", async () => {
    await register();

    const response = await agent().get("/api/users");

    const users = response.body as { email: string; password_hash: string }[];
    expect(users).toHaveLength(1);
    expect(users[0]?.email).toBe(EMAIL);
    expect(users[0]?.password_hash).not.toBe(PASSWORD);
    expect(users[0]?.password_hash.startsWith("$2")).toBe(true);
  });

  it("rejects registration without email or password", async () => {
    const response = await agent()
      .post("/api/users/register")
      .send({ firstname: "No", surname: "Credentials" });

    expect(response.status).toBe(400);
  });

  it("rejects a duplicate email", async () => {
    await register();

    const duplicate = await agent()
      .post("/api/users/register")
      .send({ email: EMAIL, password: PASSWORD, phonenumber: 700999888 });

    expect(duplicate.status).toBeGreaterThanOrEqual(400);
    expect(duplicate.status).not.toBe(201);
  });

  it("rejects login without email or password", async () => {
    const response = await agent().post("/api/users/login").send({});

    expect(response.status).toBe(400);
  });

  it("rejects login for an unknown email", async () => {
    const response = await agent()
      .post("/api/users/login")
      .send({ email: "nobody@example.com", password: PASSWORD });

    expect(response.status).toBe(401);
  });

  it("rejects login with the wrong password", async () => {
    await register();

    const response = await agent()
      .post("/api/users/login")
      .send({ email: EMAIL, password: "wrong-password" });

    expect(response.status).toBe(401);
  });
});

describe("protected route authentication", () => {
  it("returns 401 without an Authorization header", async () => {
    const response = await agent().get("/api/users/protected");

    expect(response.status).toBe(401);
  });

  it("returns 401 when the Authorization header carries no token", async () => {
    const response = await agent()
      .get("/api/users/protected")
      .set("Authorization", "Bearer");

    expect(response.status).toBe(401);
  });

  it("returns 403 for a malformed token", async () => {
    const response = await agent()
      .get("/api/users/protected")
      .set("Authorization", "Bearer not-a-jwt");

    expect(response.status).toBe(403);
  });

  it("returns 403 for a token signed with another secret", async () => {
    const response = await agent()
      .get("/api/users/protected")
      .set(
        "Authorization",
        "Bearer eyJhbGciOiJIUzI1NiJ9.eyJlbWFpbCI6ImZha2UifQ.bad",
      );

    expect(response.status).toBe(403);
  });

  it("returns 403 for an expired token", async () => {
    const expired = signToken(
      { email: EMAIL, device_id: null },
      { expiresIn: "-1s" },
    );

    const response = await agent()
      .get("/api/users/protected")
      .set("Authorization", authHeader(expired));

    expect(response.status).toBe(403);
  });
});
