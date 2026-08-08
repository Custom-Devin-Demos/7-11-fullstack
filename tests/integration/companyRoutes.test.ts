import { describe, expect, it } from "vitest";
import { seedCompany } from "../helpers/db.js";
import { useTestApp } from "../helpers/app.js";

const agent = useTestApp();

describe("company routes", () => {
  it("GET /api/company returns an empty list initially", async () => {
    const response = await agent().get("/api/company");

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("GET /api/company returns stored companies", async () => {
    const company = await seedCompany("Seven Eleven AB");

    const response = await agent().get("/api/company");

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      { id: company.id, company_name: "Seven Eleven AB" },
    ]);
  });

  it("POST /api/company creates a company", async () => {
    const response = await agent()
      .post("/api/company")
      .send({ company_name: "New Co" });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ company_name: "New Co" });
  });
});

describe("root and unknown routes", () => {
  it("GET / responds with a greeting", async () => {
    const response = await agent().get("/");

    expect(response.status).toBe(200);
    expect(response.text).toBe("Hello, World!");
  });

  it("unknown paths respond with 404", async () => {
    const response = await agent().get("/api/does-not-exist");

    expect(response.status).toBe(404);
  });
});
