import type { Pool } from "pg";
import type {
  PositionRow,
  PulseRow,
  SoundLevelRow,
  TemperatureRow,
} from "../types/db.js";

export interface CreateTemperatureInput {
  device_id: string;
  temperature: number | null;
}

export interface CreateSoundInput {
  device_id: string;
  sound: number | null;
}

export interface CreatePulseInput {
  device_id: string;
  pulse: number | null;
}

export interface CreatePositionInput {
  device_id: string;
  latitude: number | null;
  longitude: number | null;
}

/**
 * Insert-side SQL for the sensor tables that have not been migrated into their
 * own slices yet. Reads still live in the route files.
 */
export class SensorReadingRepository {
  constructor(private readonly pool: Pool) {}

  createTemperature(input: CreateTemperatureInput): Promise<TemperatureRow> {
    return this.insert<TemperatureRow>(
      `INSERT INTO temperature (device_id, temperature)
       VALUES ($1, $2) RETURNING *`,
      [input.device_id, input.temperature],
      "temperature",
    );
  }

  createSound(input: CreateSoundInput): Promise<SoundLevelRow> {
    return this.insert<SoundLevelRow>(
      `INSERT INTO soundlevel (device_id, sound)
       VALUES ($1, $2) RETURNING *`,
      [input.device_id, input.sound],
      "soundlevel",
    );
  }

  createPulse(input: CreatePulseInput): Promise<PulseRow> {
    return this.insert<PulseRow>(
      `INSERT INTO pulse (device_id, pulse)
       VALUES ($1, $2) RETURNING *`,
      [input.device_id, input.pulse],
      "pulse",
    );
  }

  createPosition(input: CreatePositionInput): Promise<PositionRow> {
    return this.insert<PositionRow>(
      `INSERT INTO position (device_id, latitude, longitude)
       VALUES ($1, $2, $3) RETURNING *`,
      [input.device_id, input.latitude, input.longitude],
      "position",
    );
  }

  private async insert<T extends object>(
    sql: string,
    params: unknown[],
    table: string,
  ): Promise<T> {
    const result = await this.pool.query<T>(sql, params);
    const row = result.rows[0];
    if (!row) {
      throw new Error(`Failed to insert ${table} reading`);
    }
    return row;
  }
}
