import { getPool } from "./db.js";

export const REQUIRED_TABLES = [
  "company",
  "device",
  "users",
  "airquality",
  "temperature",
  "soundlevel",
  "position",
  "pulse",
] as const;

/**
 * Verifies that the migrated schema is present. The application never creates
 * or alters tables itself: migrations own the schema.
 */
export async function assertSchemaReady(): Promise<void> {
  const result = await getPool().query<{ table_name: string }>(
    `SELECT table_name
     FROM information_schema.tables
     WHERE table_schema = current_schema()
       AND table_name = ANY($1::text[])`,
    [[...REQUIRED_TABLES]],
  );

  const present = new Set(result.rows.map((row) => row.table_name));
  const missing = REQUIRED_TABLES.filter((table) => !present.has(table));

  if (missing.length > 0) {
    throw new Error(
      `Database schema is not migrated. Missing tables: ${missing.join(", ")}. ` +
        `Run "npm run migrate:up" against CONNECTION_STRING before starting the server.`,
    );
  }
}

export default assertSchemaReady;
