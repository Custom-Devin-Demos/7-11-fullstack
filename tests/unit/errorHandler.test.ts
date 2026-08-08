import { describe, expect, it, vi } from "vitest";
import errorHandler from "../../controllers/middleware/errorHandler.js";
import { HttpError } from "../../types/http.js";
import { mockRequest, mockResponse } from "../helpers/httpMocks.js";

interface StatusError extends Error {
  status?: number;
}

function handle(err: StatusError): {
  statusCode: number | undefined;
  body: unknown;
} {
  const captured = mockResponse();
  errorHandler(
    err,
    mockRequest({ method: "POST", originalUrl: "/api/airQuality" }),
    captured.res,
    vi.fn(),
  );
  return { statusCode: captured.statusCode, body: captured.body };
}

describe("errorHandler", () => {
  it("defaults to 500 for a plain error", () => {
    const result = handle(new Error("boom"));

    expect(result.statusCode).toBe(500);
    expect(result.body).toEqual({
      message: "an internal server error",
      details: "please try again later",
    });
  });

  it("uses the status carried by the error", () => {
    const notFound: StatusError = new Error("missing");
    notFound.status = 404;

    expect(handle(notFound).statusCode).toBe(404);
  });

  it("uses the status of an HttpError", () => {
    expect(handle(new HttpError(400, "bad input")).statusCode).toBe(400);
    expect(handle(new HttpError(401, "no token")).statusCode).toBe(401);
    expect(handle(new HttpError(403, "forbidden")).statusCode).toBe(403);
  });

  it("never echoes the error message back to the client", () => {
    const result = handle(new HttpError(400, "sensitive detail"));

    expect(JSON.stringify(result.body)).not.toContain("sensitive detail");
  });
});
