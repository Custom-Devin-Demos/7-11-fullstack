import type { Pool } from "pg";
import type { TemperatureRow } from "../types/db.js";

export interface TemperatureLatest {
  device_id: string;
  latest_temperature: string | null;
  latest_timestamp: Date | null;
}

export type TemperatureTrendPoint = Pick<
  TemperatureRow,
  "temperature" | "created_at"
>;

export interface CreateTemperatureInput {
  device_id: string;
  temperature: number | null;
}

export class TemperatureRepository {
  constructor(private readonly pool: Pool) {}

  async findAll(): Promise<TemperatureRow[]> {
    const result = await this.pool.query<TemperatureRow>(
      "SELECT * FROM temperature",
    );
    return result.rows;
  }

  async findLatestByDevice(
    deviceId: string,
  ): Promise<TemperatureLatest | null> {
    const result = await this.pool.query<TemperatureLatest>(
      `SELECT
         $1 AS device_id,
         (SELECT temperature FROM temperature WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_temperature,
         (SELECT created_at FROM temperature WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_timestamp`,
      [deviceId],
    );
    return result.rows[0] ?? null;
  }

  async findTrendByDevice(
    deviceId: string,
    limit: number,
  ): Promise<TemperatureTrendPoint[]> {
    const result = await this.pool.query<TemperatureTrendPoint>(
      `SELECT temperature, created_at
       FROM temperature
       WHERE device_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [deviceId, limit],
    );
    return result.rows;
  }

  async create(input: CreateTemperatureInput): Promise<TemperatureRow> {
    const result = await this.pool.query<TemperatureRow>(
      `INSERT INTO temperature (device_id, temperature)
       VALUES ($1, $2) RETURNING *`,
      [input.device_id, input.temperature],
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error("Failed to insert temperature reading");
    }
    return row;
  }
}
