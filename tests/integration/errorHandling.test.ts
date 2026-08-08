import fs from "fs";
import { describe, expect, it } from "vitest";
import { useTestApp } from "../helpers/app.js";

const agent = useTestApp();

describe("global error handler", () => {
  it("turns a thrown route error into a 500 response", async () => {
    const response = await agent().get("/error");

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      message: "an internal server error",
      details: "please try again later",
    });
  });

  it("writes the failed request to error.log", async () => {
    await agent().get("/error");

    const log = fs.readFileSync("error.log", "utf8").trimEnd().split("\n");
    const lastEntry = JSON.parse(log[log.length - 1] ?? "{}") as {
      method: string;
      url: string;
      status: number;
      message: string;
    };

    expect(lastEntry).toMatchObject({
      method: "GET",
      url: "/error",
      status: 500,
      message: "TEST ERROR",
    });
  });

  it("does not leak the error message to the client", async () => {
    const response = await agent().get("/error");

    expect(response.text).not.toContain("TEST ERROR");
  });
});
