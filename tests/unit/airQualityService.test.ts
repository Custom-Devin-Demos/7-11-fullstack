import { describe, expect, it } from "vitest";
import {
  AirQualityService,
  TREND_LIMIT,
} from "../../services/airQualityService.js";
import { HttpError } from "../../types/http.js";
import { fakePool } from "../helpers/fakePool.js";

const createdAt = new Date("2026-01-01T00:00:00.000Z");

describe("AirQualityService", () => {
  it("listReadings returns the repository rows", async () => {
    const { pool } = fakePool(() => [
      {
        id: 1,
        device_id: "d1",
        smoke: "1.00",
        propane: "2.00",
        co2: "3.00",
        created_at: createdAt,
      },
    ]);

    const readings = await new AirQualityService(pool).listReadings();

    expect(readings).toHaveLength(1);
  });

  it("getLatest returns the latest reading", async () => {
    const { pool } = fakePool(() => [
      {
        device_id: "d1",
        latest_smoke: "1.00",
        latest_propane: "2.00",
        latest_co2: "3.00",
        latest_timestamp: createdAt,
      },
    ]);

    const latest = await new AirQualityService(pool).getLatest("d1");

    expect(latest.latest_timestamp).toEqual(createdAt);
  });

  it("getLatest throws a 404 HttpError when the device has no reading", async () => {
    const { pool } = fakePool(() => [
      {
        device_id: "d1",
        latest_smoke: null,
        latest_propane: null,
        latest_co2: null,
        latest_timestamp: null,
      },
    ]);

    const error = await new AirQualityService(pool)
      .getLatest("d1")
      .catch((err: unknown) => err);

    expect(error).toBeInstanceOf(HttpError);
    expect(error).toMatchObject({
      status: 404,
      message: "No data found for device 'd1'",
    });
  });

  it("getLatest throws a 404 HttpError when the query returns no row", async () => {
    const { pool } = fakePool(() => []);

    await expect(
      new AirQualityService(pool).getLatest("d1"),
    ).rejects.toBeInstanceOf(HttpError);
  });

  it("getTrend wraps the readings with the device id and uses the trend limit", async () => {
    const { pool, calls } = fakePool(() => [
      { smoke: "1.00", propane: "2.00", co2: "3.00", created_at: createdAt },
    ]);

    const trend = await new AirQualityService(pool).getTrend("d1");

    expect(trend).toEqual({
      device_id: "d1",
      trend: [
        { smoke: "1.00", propane: "2.00", co2: "3.00", created_at: createdAt },
      ],
    });
    expect(calls[0]?.params).toEqual(["d1", TREND_LIMIT]);
  });

  it("getTrend throws a 404 HttpError when there are no readings", async () => {
    const { pool } = fakePool(() => []);

    const error = await new AirQualityService(pool)
      .getTrend("d1")
      .catch((err: unknown) => err);

    expect(error).toBeInstanceOf(HttpError);
    expect(error).toMatchObject({
      status: 404,
      message: "No airquality trend found for device 'd1'",
    });
  });

  it("createReading forwards the input to the repository", async () => {
    const { pool, calls } = fakePool(() => [
      {
        id: 1,
        device_id: "d1",
        smoke: "1.00",
        propane: null,
        co2: null,
        created_at: createdAt,
      },
    ]);

    const created = await new AirQualityService(pool).createReading({
      device_id: "d1",
      smoke: 1,
      propane: null,
      co2: null,
    });

    expect(created.device_id).toBe("d1");
    expect(calls[0]?.params).toEqual(["d1", 1, null, null]);
  });
});
