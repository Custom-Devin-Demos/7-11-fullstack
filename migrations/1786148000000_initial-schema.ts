import type { MigrationBuilder } from "node-pg-migrate";

export const shorthands = undefined;

export function up(pgm: MigrationBuilder): void {
  pgm.createTable("company", {
    id: { type: "serial", primaryKey: true },
    company_name: { type: "text" },
  });

  pgm.createTable("device", {
    id: { type: "varchar(150)", primaryKey: true },
  });

  pgm.createTable("users", {
    id: { type: "serial", primaryKey: true },
    company_id: { type: "integer", references: '"company"("id")' },
    firstname: { type: "varchar(50)" },
    surname: { type: "varchar(50)" },
    password_hash: { type: "varchar(255)" },
    email: { type: "varchar(100)", unique: true },
    phonenumber: { type: "integer", unique: true },
    device_id: { type: "varchar(150)", references: '"device"("id")' },
    role: { type: "text", default: "user" },
  });

  pgm.createTable("airquality", {
    id: { type: "serial", primaryKey: true },
    device_id: { type: "varchar(150)", references: '"device"("id")' },
    smoke: { type: "decimal(9,2)" },
    propane: { type: "decimal(9,2)" },
    co2: { type: "decimal(9,2)" },
    created_at: { type: "timestamp", default: pgm.func("now()") },
  });

  pgm.createTable("temperature", {
    id: { type: "serial", primaryKey: true },
    device_id: { type: "varchar(150)", references: '"device"("id")' },
    temperature: { type: "decimal(5,2)" },
    created_at: { type: "timestamp", default: pgm.func("now()") },
  });

  pgm.createTable("soundlevel", {
    id: { type: "serial", primaryKey: true },
    device_id: { type: "varchar(150)", references: '"device"("id")' },
    sound: { type: "integer" },
    created_at: { type: "timestamp", default: pgm.func("now()") },
  });

  pgm.createTable("position", {
    id: { type: "serial", primaryKey: true },
    device_id: { type: "varchar(150)", references: '"device"("id")' },
    latitude: { type: "decimal(9,6)" },
    longitude: { type: "decimal(9,6)" },
    created_at: { type: "timestamp", default: pgm.func("now()") },
  });

  pgm.createTable("pulse", {
    id: { type: "serial", primaryKey: true },
    device_id: { type: "varchar(150)", references: '"device"("id")' },
    pulse: { type: "integer" },
    created_at: { type: "timestamp", default: pgm.func("now()") },
  });
}

export function down(pgm: MigrationBuilder): void {
  pgm.dropTable("pulse");
  pgm.dropTable("position");
  pgm.dropTable("soundlevel");
  pgm.dropTable("temperature");
  pgm.dropTable("airquality");
  pgm.dropTable("users");
  pgm.dropTable("device");
  pgm.dropTable("company");
}
