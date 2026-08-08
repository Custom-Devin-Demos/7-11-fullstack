import type { Pool } from "pg";
import type { PulseRow } from "../types/db.js";

export interface PulseLatest {
  device_id: string;
  latest_pulse: number | null;
  latest_timestamp: Date | null;
}

export type PulseTrendPoint = Pick<PulseRow, "pulse" | "created_at">;

export interface CreatePulseInput {
  device_id: string;
  pulse: number | null;
}

export class PulseRepository {
  constructor(private readonly pool: Pool) {}

  async findAll(): Promise<PulseRow[]> {
    const result = await this.pool.query<PulseRow>("SELECT * FROM pulse");
    return result.rows;
  }

  async findLatestByDevice(deviceId: string): Promise<PulseLatest | null> {
    const result = await this.pool.query<PulseLatest>(
      `SELECT
         $1 AS device_id,
         (SELECT pulse FROM pulse WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_pulse,
         (SELECT created_at FROM pulse WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_timestamp`,
      [deviceId],
    );
    return result.rows[0] ?? null;
  }

  async findTrendByDevice(
    deviceId: string,
    limit: number,
  ): Promise<PulseTrendPoint[]> {
    const result = await this.pool.query<PulseTrendPoint>(
      `SELECT pulse, created_at
       FROM pulse
       WHERE device_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [deviceId, limit],
    );
    return result.rows;
  }

  async create(input: CreatePulseInput): Promise<PulseRow> {
    const result = await this.pool.query<PulseRow>(
      `INSERT INTO pulse (device_id, pulse)
       VALUES ($1, $2) RETURNING *`,
      [input.device_id, input.pulse],
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error("Failed to insert pulse reading");
    }
    return row;
  }
}
