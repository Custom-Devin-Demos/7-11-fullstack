import { beforeEach, describe, expect, it } from "vitest";
import { seedDevice, seedReading } from "../helpers/db.js";
import { useTestApp } from "../helpers/app.js";

interface SensorSpec {
  name: string;
  basePath: string;
  table: string;
  /** Columns (besides device_id) written by a reading. */
  columns: string[];
  /** Values matching `columns`, for the newest reading. */
  values: number[];
  /** Body accepted by `POST /`. */
  body: Record<string, number>;
  /** Fields the `latest-data` response is expected to expose. */
  latestFields: string[];
  /** Fields a trend point is expected to expose. */
  trendFields: string[];
  trendNotFoundMessage: (deviceId: string) => string;
  latestNotFoundMessage: (deviceId: string) => string;
}

const DEVICE_ID = "sensor-device";

const specs: SensorSpec[] = [
  {
    name: "airQuality",
    basePath: "/api/airQuality",
    table: "airquality",
    columns: ["smoke", "propane", "co2"],
    values: [5.2, 3.1, 2.7],
    body: { smoke: 5.2, propane: 3.1, co2: 2.7 },
    latestFields: [
      "latest_smoke",
      "latest_propane",
      "latest_co2",
      "latest_timestamp",
    ],
    trendFields: ["smoke", "propane", "co2", "created_at"],
    trendNotFoundMessage: (id) =>
      `No airquality trend found for device '${id}'`,
    latestNotFoundMessage: (id) => `No data found for device '${id}'`,
  },
  {
    name: "temperature",
    basePath: "/api/temp",
    table: "temperature",
    columns: ["temperature"],
    values: [21.5],
    body: { temperature: 21.5 },
    latestFields: ["latest_temperature", "latest_timestamp"],
    trendFields: ["temperature", "created_at"],
    trendNotFoundMessage: (id) =>
      `No temperature trend found for device '${id}'`,
    latestNotFoundMessage: (id) => `No data found for device '${id}'`,
  },
  {
    name: "sound",
    basePath: "/api/sound",
    table: "soundlevel",
    columns: ["sound"],
    values: [42],
    body: { sound: 42 },
    latestFields: ["latest_sound", "latest_timestamp"],
    trendFields: ["sound", "created_at"],
    trendNotFoundMessage: (id) => `No sound trend found for device '${id}'`,
    latestNotFoundMessage: (id) => `No sound data found for device '${id}'`,
  },
  {
    name: "pulse",
    basePath: "/api/pulse",
    table: "pulse",
    columns: ["pulse"],
    values: [78],
    body: { pulse: 78 },
    latestFields: ["latest_pulse", "latest_timestamp"],
    trendFields: ["pulse", "created_at"],
    trendNotFoundMessage: (id) => `No pulse trend found for device '${id}'`,
    latestNotFoundMessage: (id) => `No data found for device '${id}'`,
  },
  {
    name: "gps",
    basePath: "/api/gps",
    table: "position",
    columns: ["latitude", "longitude"],
    values: [59.334591, 18.06324],
    body: { latitude: 59.334591, longitude: 18.06324 },
    latestFields: ["latest_latitude", "latest_longitude", "latest_timestamp"],
    trendFields: ["latitude", "longitude", "created_at"],
    trendNotFoundMessage: (id) => `No gps trend found for device '${id}'`,
    latestNotFoundMessage: (id) => `No data found for device '${id}'`,
  },
];

const agent = useTestApp();

describe.each(specs)("$name routes ($basePath)", (spec) => {
  beforeEach(async () => {
    await seedDevice(DEVICE_ID);
  });

  async function insertReadings(count: number): Promise<void> {
    for (let index = 0; index < count; index += 1) {
      await seedReading(
        {
          table: spec.table,
          columns: ["device_id", ...spec.columns],
          values: [DEVICE_ID, ...spec.values],
        },
        new Date(Date.UTC(2026, 0, 1, 0, index)),
      );
    }
  }

  it("GET / returns an empty list when there are no readings", async () => {
    const response = await agent().get(spec.basePath);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("GET / returns stored readings", async () => {
    await insertReadings(2);

    const response = await agent().get(spec.basePath);

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body).toHaveLength(2);
  });

  it("POST / stores a reading", async () => {
    const response = await agent()
      .post(spec.basePath)
      .send({ device_id: DEVICE_ID, ...spec.body });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ device_id: DEVICE_ID });

    const stored = await agent().get(spec.basePath);
    expect(stored.body).toHaveLength(1);
  });

  it("POST / fails when the device does not exist", async () => {
    const response = await agent()
      .post(spec.basePath)
      .send({ device_id: "unknown-device", ...spec.body });

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.status).not.toBe(201);
  });

  it("GET /:id/latest-data returns the newest values", async () => {
    await insertReadings(3);

    const response = await agent().get(
      `${spec.basePath}/${DEVICE_ID}/latest-data`,
    );

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ device_id: DEVICE_ID });
    for (const field of spec.latestFields) {
      expect(response.body).toHaveProperty(field);
      expect((response.body as Record<string, unknown>)[field]).not.toBeNull();
    }
  });

  it("GET /:id/latest-data returns 404 when the device has no readings", async () => {
    const response = await agent().get(
      `${spec.basePath}/${DEVICE_ID}/latest-data`,
    );

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      message: spec.latestNotFoundMessage(DEVICE_ID),
    });
  });

  it("GET /:id/trend returns the readings", async () => {
    await insertReadings(3);

    const response = await agent().get(`${spec.basePath}/${DEVICE_ID}/trend`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ device_id: DEVICE_ID });
    const trend = (response.body as { trend: Record<string, unknown>[] }).trend;
    expect(trend).toHaveLength(3);
    for (const field of spec.trendFields) {
      expect(trend[0]).toHaveProperty(field);
    }
  });

  it("GET /:id/trend caps the result at 50 readings, newest first", async () => {
    await insertReadings(52);

    const response = await agent().get(`${spec.basePath}/${DEVICE_ID}/trend`);

    expect(response.status).toBe(200);
    const trend = (response.body as { trend: { created_at: string }[] }).trend;
    expect(trend).toHaveLength(50);
    const timestamps = trend.map((point) => Date.parse(point.created_at));
    const sortedDescending = [...timestamps].sort((a, b) => b - a);
    expect(timestamps).toEqual(sortedDescending);
  });

  it("GET /:id/trend returns 404 when the device has no readings", async () => {
    const response = await agent().get(`${spec.basePath}/${DEVICE_ID}/trend`);

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      message: spec.trendNotFoundMessage(DEVICE_ID),
    });
  });
});

describe("airQuality specific behaviour", () => {
  it("POST /api/airQuality rejects a body without device_id", async () => {
    const response = await agent()
      .post("/api/airQuality")
      .send({ smoke: 1, propane: 2, co2: 3 });

    expect(response.status).toBe(400);
  });
});
