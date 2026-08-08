import { describe, expect, it, vi } from "vitest";
import {
  createAirQuality,
  getLatestAirQuality,
  listAirQuality,
} from "../../controllers/airQualityController.js";
import type { DeviceIdParam } from "../../types/http.js";
import { fakePool } from "../helpers/fakePool.js";
import { mockRequest, mockResponse } from "../helpers/httpMocks.js";

const createdAt = new Date("2026-01-01T00:00:00.000Z");

interface CreateBody {
  device_id?: string;
  smoke?: number;
  propane?: number;
  co2?: number;
}

describe("airQualityController", () => {
  it("maps an HttpError to its status without reaching the error handler", async () => {
    const { pool } = fakePool(() => []);
    const req = mockRequest<DeviceIdParam>({ params: { id: "d1" }, pool });
    const captured = mockResponse();
    const next = vi.fn();

    await getLatestAirQuality(req, captured.res, next);

    expect(captured.statusCode).toBe(404);
    expect(captured.body).toEqual({ message: "No data found for device 'd1'" });
    expect(next).not.toHaveBeenCalled();
  });

  it("forwards unexpected errors to the global error handler", async () => {
    const { pool } = fakePool(() => new Error("connection terminated"));
    const captured = mockResponse();
    const next = vi.fn();

    await listAirQuality(mockRequest({ pool }), captured.res, next);

    expect(captured.statusCode).toBeUndefined();
    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0]?.[0]).toBeInstanceOf(Error);
  });

  it("defaults missing measurements to null on create", async () => {
    const { pool, calls } = fakePool(() => [
      {
        id: 1,
        device_id: "d1",
        smoke: null,
        propane: null,
        co2: null,
        created_at: createdAt,
      },
    ]);
    const captured = mockResponse();
    const next = vi.fn();

    await createAirQuality(
      mockRequest<Record<string, string>, unknown, CreateBody>({
        method: "POST",
        body: { device_id: "d1" },
        pool,
      }),
      captured.res,
      next,
    );

    expect(captured.statusCode).toBe(201);
    expect(calls[0]?.params).toEqual(["d1", null, null, null]);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects a create without device_id", async () => {
    const { pool, calls } = fakePool(() => []);
    const captured = mockResponse();
    const next = vi.fn();

    await createAirQuality(
      mockRequest<Record<string, string>, unknown, CreateBody>({
        method: "POST",
        body: {},
        pool,
      }),
      captured.res,
      next,
    );

    expect(captured.statusCode).toBe(400);
    expect(captured.body).toEqual({ message: "device_id is required" });
    expect(calls).toHaveLength(0);
  });
});
