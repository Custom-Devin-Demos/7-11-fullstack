import { describe, expect, it } from "vitest";
import { AirQualityRepository } from "../../repositories/airQualityRepository.js";
import { fakePool } from "../helpers/fakePool.js";

const row = {
  id: 1,
  device_id: "d1",
  smoke: "1.00",
  propane: "2.00",
  co2: "3.00",
  created_at: new Date("2026-01-01T00:00:00.000Z"),
};

describe("AirQualityRepository", () => {
  it("findAll selects every reading", async () => {
    const { pool, calls } = fakePool(() => [row]);

    const rows = await new AirQualityRepository(pool).findAll();

    expect(rows).toEqual([row]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.sql).toContain("FROM airquality");
  });

  it("findLatestByDevice passes the device id and returns the single row", async () => {
    const latest = {
      device_id: "d1",
      latest_smoke: "1.00",
      latest_propane: "2.00",
      latest_co2: "3.00",
      latest_timestamp: row.created_at,
    };
    const { pool, calls } = fakePool(() => [latest]);

    const result = await new AirQualityRepository(pool).findLatestByDevice(
      "d1",
    );

    expect(result).toEqual(latest);
    expect(calls[0]?.params).toEqual(["d1"]);
  });

  it("findLatestByDevice returns null when the query yields no row", async () => {
    const { pool } = fakePool(() => []);

    const result = await new AirQualityRepository(pool).findLatestByDevice(
      "d1",
    );

    expect(result).toBeNull();
  });

  it("findTrendByDevice passes the device id and the limit", async () => {
    const { pool, calls } = fakePool(() => [
      {
        smoke: "1.00",
        propane: "2.00",
        co2: "3.00",
        created_at: row.created_at,
      },
    ]);

    const trend = await new AirQualityRepository(pool).findTrendByDevice(
      "d1",
      50,
    );

    expect(trend).toHaveLength(1);
    expect(calls[0]?.params).toEqual(["d1", 50]);
    expect(calls[0]?.sql).toContain("ORDER BY created_at DESC");
  });

  it("create inserts the reading and returns the stored row", async () => {
    const { pool, calls } = fakePool(() => [row]);

    const created = await new AirQualityRepository(pool).create({
      device_id: "d1",
      smoke: 1,
      propane: 2,
      co2: 3,
    });

    expect(created).toEqual(row);
    expect(calls[0]?.sql).toContain("INSERT INTO airquality");
    expect(calls[0]?.params).toEqual(["d1", 1, 2, 3]);
  });

  it("create throws when the insert returns no row", async () => {
    const { pool } = fakePool(() => []);

    await expect(
      new AirQualityRepository(pool).create({
        device_id: "d1",
        smoke: null,
        propane: null,
        co2: null,
      }),
    ).rejects.toThrow("Failed to insert airquality reading");
  });

  it("propagates database errors", async () => {
    const { pool } = fakePool(() => new Error("connection terminated"));

    await expect(new AirQualityRepository(pool).findAll()).rejects.toThrow(
      "connection terminated",
    );
  });
});
