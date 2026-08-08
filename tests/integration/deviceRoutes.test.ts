import { describe, expect, it } from "vitest";
import { seedDevice, seedReading } from "../helpers/db.js";
import { useTestApp } from "../helpers/app.js";

const agent = useTestApp();
const DEVICE_ID = "aggregate-device";

async function seedOneOfEach(): Promise<void> {
  await seedDevice(DEVICE_ID);
  const createdAt = new Date(Date.UTC(2026, 0, 1, 12, 0, 0));
  await seedReading(
    {
      table: "airquality",
      columns: ["device_id", "smoke", "propane", "co2"],
      values: [DEVICE_ID, 1.5, 2.5, 3.5],
    },
    createdAt,
  );
  await seedReading(
    {
      table: "temperature",
      columns: ["device_id", "temperature"],
      values: [DEVICE_ID, 20.5],
    },
    createdAt,
  );
  await seedReading(
    {
      table: "soundlevel",
      columns: ["device_id", "sound"],
      values: [DEVICE_ID, 33],
    },
    createdAt,
  );
  await seedReading(
    {
      table: "pulse",
      columns: ["device_id", "pulse"],
      values: [DEVICE_ID, 66],
    },
    createdAt,
  );
  await seedReading(
    {
      table: "position",
      columns: ["device_id", "latitude", "longitude"],
      values: [DEVICE_ID, 59.1, 18.1],
    },
    createdAt,
  );
}

describe("device routes", () => {
  it("GET /api/device returns an empty list initially", async () => {
    const response = await agent().get("/api/device");

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("POST /api/device creates a device and GET / lists it", async () => {
    const created = await agent().post("/api/device").send({ id: DEVICE_ID });

    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ id: DEVICE_ID });

    const listed = await agent().get("/api/device");
    expect(listed.body).toEqual([{ id: DEVICE_ID }]);
  });

  it("POST /api/device rejects a duplicate id", async () => {
    await seedDevice(DEVICE_ID);

    const response = await agent().post("/api/device").send({ id: DEVICE_ID });

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.status).not.toBe(201);
  });

  it("GET /api/device/:id/latest-data aggregates every sensor", async () => {
    await seedOneOfEach();

    const response = await agent().get(`/api/device/${DEVICE_ID}/latest-data`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      device_id: DEVICE_ID,
      latest_temperature: "20.50",
      latest_pulse: 66,
      latest_sound: 33,
    });
    expect(response.body).toHaveProperty("latest_timestamp");
    expect(
      (response.body as { latest_timestamp: string | null }).latest_timestamp,
    ).not.toBeNull();
  });

  it("GET /api/device/:id/latest-data returns nulls for an unknown device", async () => {
    const response = await agent().get("/api/device/nobody/latest-data");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      device_id: "nobody",
      latest_temperature: null,
      latest_pulse: null,
      latest_timestamp: null,
    });
  });

  it("GET /api/device/:id/trend returns one series per sensor", async () => {
    await seedOneOfEach();

    const response = await agent().get(`/api/device/${DEVICE_ID}/trend`);

    expect(response.status).toBe(200);
    const body = response.body as {
      device_id: string;
      trend: Record<string, unknown[]>;
    };
    expect(body.device_id).toBe(DEVICE_ID);
    for (const series of [
      "temperature",
      "airquality",
      "pulse",
      "position",
      "soundlevel",
    ]) {
      expect(body.trend[series]).toHaveLength(1);
    }
  });

  it("GET /api/device/:id/trend returns empty series for an unknown device", async () => {
    const response = await agent().get("/api/device/nobody/trend");

    expect(response.status).toBe(200);
    const body = response.body as { trend: Record<string, unknown[]> };
    expect(body.trend.temperature).toEqual([]);
    expect(body.trend.airquality).toEqual([]);
  });
});
