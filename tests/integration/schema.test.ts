import { afterAll, describe, expect, it } from "vitest";
import { closeTestPool, testPool } from "../helpers/db.js";
import setupTables from "../../models/setupDB.js";

const expectedTables = [
  "airquality",
  "company",
  "device",
  "position",
  "pulse",
  "soundlevel",
  "temperature",
  "users",
];

afterAll(async () => {
  await closeTestPool();
});

describe("test database schema", () => {
  it("contains every application table", async () => {
    const result = await testPool().query<{ tablename: string }>(
      "SELECT tablename FROM pg_tables WHERE schemaname = current_schema()",
    );
    const tables = result.rows.map((row) => row.tablename);

    for (const table of expectedTables) {
      expect(tables).toContain(table);
    }
  });

  it("setupTables can be run again without failing", async () => {
    await expect(setupTables()).resolves.toBeUndefined();
  });

  it("rejects a sensor reading for an unknown device", async () => {
    await expect(
      testPool().query(
        "INSERT INTO airquality (device_id, smoke) VALUES ($1, $2)",
        ["missing-device", 1],
      ),
    ).rejects.toThrow(/foreign key/i);
  });
});
