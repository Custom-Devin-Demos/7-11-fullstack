import { getPool } from "./db.js";

const createTablesQuery = `
  CREATE TABLE IF NOT EXISTS "company" (
    "id" SERIAL PRIMARY KEY,
    "company_name" TEXT
  );

  CREATE TABLE IF NOT EXISTS "device" (
    "id" VARCHAR(150) PRIMARY KEY
  );

  CREATE TABLE IF NOT EXISTS "users" (
    "id" SERIAL PRIMARY KEY,
    "company_id" INT REFERENCES "company" ("id"),
    "firstname" VARCHAR(50),
    "surname" VARCHAR(50),
    "password_hash" VARCHAR(255),
    "email" VARCHAR(100) UNIQUE,
    "phonenumber" INTEGER UNIQUE,
    "device_id" VARCHAR(150) REFERENCES "device" ("id"),
    "role" TEXT DEFAULT 'user'
  );

  CREATE TABLE IF NOT EXISTS "airquality" (
    "id" SERIAL PRIMARY KEY,
    "device_id" VARCHAR(150) REFERENCES "device" ("id"),
    "smoke" DECIMAL(9,2),
    "propane" DECIMAL(9,2),
    "co2" DECIMAL(9,2),
    "created_at" TIMESTAMP DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS "temperature" (
    "id" SERIAL PRIMARY KEY,
    "device_id" VARCHAR(150) REFERENCES "device" ("id"),
    "temperature" DECIMAL(5,2),
    "created_at" TIMESTAMP DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS "soundlevel" (
    "id" SERIAL PRIMARY KEY,
    "device_id" VARCHAR(150) REFERENCES "device" ("id"),
    "sound" INT,
    "created_at" TIMESTAMP DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS "position" (
    "id" SERIAL PRIMARY KEY,
    "device_id" VARCHAR(150) REFERENCES "device" ("id"),
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "created_at" TIMESTAMP DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS "pulse" (
    "id" SERIAL PRIMARY KEY,
    "device_id" VARCHAR(150) REFERENCES "device" ("id"),
    "pulse" INT,
    "created_at" TIMESTAMP DEFAULT now()
  );
`;

export async function setupTables(): Promise<void> {
  await getPool().query(createTablesQuery);
  console.log("All tables and constraints are in place.");
}

export default setupTables;
