import type { Pool } from "pg";
import { getPool } from "../../models/db.js";
import type { CompanyRow, DeviceRow } from "../../types/db.js";

export function testPool(): Pool {
  return getPool();
}

/** Empties every table in the test database, resetting sequences. */
export async function truncateAll(): Promise<void> {
  const pool = testPool();
  const result = await pool.query<{ tablename: string }>(
    `SELECT tablename FROM pg_tables
     WHERE schemaname = current_schema()
       AND tablename NOT LIKE 'pgmigrations%'
       AND tablename NOT LIKE 'knex_%'`,
  );

  if (result.rows.length === 0) {
    return;
  }

  const tables = result.rows
    .map((row) => `"${row.tablename.replace(/"/g, '""')}"`)
    .join(", ");
  await pool.query(`TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`);
}

export async function closeTestPool(): Promise<void> {
  await testPool().end();
}

export async function seedDevice(id = "test-device"): Promise<DeviceRow> {
  const result = await testPool().query<DeviceRow>(
    `INSERT INTO device (id) VALUES ($1)
     ON CONFLICT (id) DO UPDATE SET id = EXCLUDED.id
     RETURNING *`,
    [id],
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error(`Failed to seed device '${id}'`);
  }
  return row;
}

export async function seedCompany(
  companyName = "Test Company",
): Promise<CompanyRow> {
  const result = await testPool().query<CompanyRow>(
    `INSERT INTO company (company_name) VALUES ($1) RETURNING *`,
    [companyName],
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error("Failed to seed company");
  }
  return row;
}

export interface SensorSeed {
  table: string;
  columns: string[];
  values: unknown[];
}

/** Inserts one sensor reading with an explicit `created_at`. */
export async function seedReading(
  seed: SensorSeed,
  createdAt: Date,
): Promise<void> {
  const columns = [...seed.columns, "created_at"];
  const placeholders = columns.map((_column, index) => `$${index + 1}`);
  await testPool().query(
    `INSERT INTO ${seed.table} (${columns.join(", ")}) VALUES (${placeholders.join(", ")})`,
    [...seed.values, createdAt],
  );
}
