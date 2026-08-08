import type { Pool } from "pg";
import type { SoundLevelRow } from "../types/db.js";

export interface SoundLevelLatest {
  device_id: string;
  latest_sound: number | null;
  latest_timestamp: Date | null;
}

export type SoundLevelTrendPoint = Pick<SoundLevelRow, "sound" | "created_at">;

export interface CreateSoundLevelInput {
  device_id: string;
  sound: number | null;
}

export class SoundLevelRepository {
  constructor(private readonly pool: Pool) {}

  async findAll(): Promise<SoundLevelRow[]> {
    const result = await this.pool.query<SoundLevelRow>(
      "SELECT * FROM soundlevel",
    );
    return result.rows;
  }

  async findLatestByDevice(deviceId: string): Promise<SoundLevelLatest | null> {
    const result = await this.pool.query<SoundLevelLatest>(
      `SELECT
         $1 AS device_id,
         (SELECT sound FROM soundlevel WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_sound,
         (SELECT created_at FROM soundlevel WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_timestamp`,
      [deviceId],
    );
    return result.rows[0] ?? null;
  }

  async findTrendByDevice(
    deviceId: string,
    limit: number,
  ): Promise<SoundLevelTrendPoint[]> {
    const result = await this.pool.query<SoundLevelTrendPoint>(
      `SELECT sound, created_at
       FROM soundlevel
       WHERE device_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [deviceId, limit],
    );
    return result.rows;
  }

  async create(input: CreateSoundLevelInput): Promise<SoundLevelRow> {
    const result = await this.pool.query<SoundLevelRow>(
      `INSERT INTO soundlevel (device_id, sound)
       VALUES ($1, $2) RETURNING *`,
      [input.device_id, input.sound],
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error("Failed to insert sound level reading");
    }
    return row;
  }
}
