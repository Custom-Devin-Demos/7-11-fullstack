import type { Pool } from "pg";
import type { PositionRow } from "../types/db.js";

export interface PositionLatest {
  device_id: string;
  latest_latitude: string | null;
  latest_longitude: string | null;
  latest_timestamp: Date | null;
}

export type PositionTrendPoint = Pick<
  PositionRow,
  "latitude" | "longitude" | "created_at"
>;

export interface CreatePositionInput {
  device_id: string;
  latitude: number | null;
  longitude: number | null;
}

export class PositionRepository {
  constructor(private readonly pool: Pool) {}

  async findAll(): Promise<PositionRow[]> {
    const result = await this.pool.query<PositionRow>("SELECT * FROM position");
    return result.rows;
  }

  async findLatestByDevice(deviceId: string): Promise<PositionLatest | null> {
    const result = await this.pool.query<PositionLatest>(
      `SELECT
         $1 AS device_id,
         (SELECT latitude FROM position WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_latitude,
         (SELECT longitude FROM position WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_longitude,
         (SELECT created_at FROM position WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_timestamp`,
      [deviceId],
    );
    return result.rows[0] ?? null;
  }

  async findTrendByDevice(
    deviceId: string,
    limit: number,
  ): Promise<PositionTrendPoint[]> {
    const result = await this.pool.query<PositionTrendPoint>(
      `SELECT latitude, longitude, created_at
       FROM position
       WHERE device_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [deviceId, limit],
    );
    return result.rows;
  }

  async create(input: CreatePositionInput): Promise<PositionRow> {
    const result = await this.pool.query<PositionRow>(
      `INSERT INTO position (device_id, latitude, longitude)
       VALUES ($1, $2, $3) RETURNING *`,
      [input.device_id, input.latitude, input.longitude],
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error("Failed to insert position reading");
    }
    return row;
  }
}
