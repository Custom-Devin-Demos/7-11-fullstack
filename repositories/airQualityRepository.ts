import type { Pool } from "pg";
import type { AirQualityRow } from "../types/db.js";

export interface AirQualityLatest {
  device_id: string;
  latest_smoke: string | null;
  latest_propane: string | null;
  latest_co2: string | null;
  latest_timestamp: Date | null;
}

export interface AirQualityTrendPoint {
  smoke: string | null;
  propane: string | null;
  co2: string | null;
  created_at: Date;
}

export interface CreateAirQualityInput {
  device_id: string;
  smoke: number | null;
  propane: number | null;
  co2: number | null;
}

export class AirQualityRepository {
  constructor(private readonly pool: Pool) {}

  async findAll(): Promise<AirQualityRow[]> {
    const result = await this.pool.query<AirQualityRow>(
      "SELECT * FROM airquality",
    );
    return result.rows;
  }

  async findLatestByDevice(deviceId: string): Promise<AirQualityLatest | null> {
    const result = await this.pool.query<AirQualityLatest>(
      `SELECT
         $1 AS device_id,
         (SELECT smoke FROM airquality WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_smoke,
         (SELECT propane FROM airquality WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_propane,
         (SELECT co2 FROM airquality WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_co2,
         (SELECT created_at FROM airquality WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_timestamp`,
      [deviceId],
    );
    return result.rows[0] ?? null;
  }

  async findTrendByDevice(
    deviceId: string,
    limit: number,
  ): Promise<AirQualityTrendPoint[]> {
    const result = await this.pool.query<AirQualityTrendPoint>(
      `SELECT smoke, propane, co2, created_at
       FROM airquality
       WHERE device_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [deviceId, limit],
    );
    return result.rows;
  }

  async create(input: CreateAirQualityInput): Promise<AirQualityRow> {
    const result = await this.pool.query<AirQualityRow>(
      `INSERT INTO airquality (device_id, smoke, propane, co2)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [input.device_id, input.smoke, input.propane, input.co2],
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error("Failed to insert airquality reading");
    }
    return row;
  }
}
