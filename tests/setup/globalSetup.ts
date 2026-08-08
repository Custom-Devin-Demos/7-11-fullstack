import { execFile } from "child_process";
import fs from "fs";
import path from "path";
import { promisify } from "util";
import { Client } from "pg";
import {
  adminConnectionUrl,
  resolveTestDatabaseUrl,
  testDatabaseName,
} from "./testDatabase.js";

const execFileAsync = promisify(execFile);
const repoRoot = path.resolve(import.meta.dirname, "..", "..");

async function ensureDatabase(testUrl: string): Promise<void> {
  const name = testDatabaseName(testUrl);
  const admin = new Client({ connectionString: adminConnectionUrl(testUrl) });
  await admin.connect();
  try {
    const existing = await admin.query<{ datname: string }>(
      "SELECT datname FROM pg_database WHERE datname = $1",
      [name],
    );
    if (existing.rowCount === 0) {
      await admin.query(`CREATE DATABASE "${name.replace(/"/g, '""')}"`);
    }
  } finally {
    await admin.end();
  }
}

function hasNpmScript(name: string): boolean {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"),
  ) as { scripts?: Record<string, string> };
  return typeof manifest.scripts?.[name] === "string";
}

/**
 * Creates the schema in the test database: through the migration tooling when
 * it exists, otherwise through the `CREATE TABLE IF NOT EXISTS` bootstrap.
 */
async function applySchema(testUrl: string): Promise<void> {
  if (
    hasNpmScript("migrate:up") &&
    fs.existsSync(path.join(repoRoot, "migrations"))
  ) {
    await execFileAsync("npm", ["run", "--silent", "migrate:up"], {
      cwd: repoRoot,
      env: {
        ...process.env,
        CONNECTION_STRING: testUrl,
        DATABASE_URL: testUrl,
      },
    });
    return;
  }

  const { setupTables } = await import("../../models/setupDB.js");
  await setupTables();
}

export default async function setup(): Promise<void> {
  const testUrl = resolveTestDatabaseUrl();
  process.env.CONNECTION_STRING = testUrl;
  process.env.DATABASE_URL = testUrl;

  await ensureDatabase(testUrl);
  await applySchema(testUrl);

  const { getPool } = await import("../../models/db.js");
  await getPool().end();
}
