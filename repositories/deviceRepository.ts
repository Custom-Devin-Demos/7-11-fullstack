import type { Pool } from "pg";
import type {
  AirQualityRow,
  DeviceRow,
  PositionRow,
  PulseRow,
  SoundLevelRow,
  TemperatureRow,
} from "../types/db.js";

export interface DeviceLatest {
  device_id: string;
  latest_temperature: string | null;
  latest_pulse: number | null;
  latest_smoke: string | null;
  latest_propane: string | null;
  latest_co2: string | null;
  latest_sound: number | null;
  latest_latitude: string | null;
  latest_longitude: string | null;
  latest_timestamp: Date | null;
}

export interface DeviceTrend {
  temperature: Pick<TemperatureRow, "temperature" | "created_at">[];
  airquality: Pick<AirQualityRow, "smoke" | "propane" | "co2" | "created_at">[];
  pulse: Pick<PulseRow, "pulse" | "created_at">[];
  position: Pick<PositionRow, "latitude" | "longitude" | "created_at">[];
  soundlevel: Pick<SoundLevelRow, "sound" | "created_at">[];
}

export class DeviceRepository {
  constructor(private readonly pool: Pool) {}

  async findAll(): Promise<DeviceRow[]> {
    const result = await this.pool.query<DeviceRow>("SELECT * FROM device");
    return result.rows;
  }

  async findById(id: string): Promise<DeviceRow | null> {
    const result = await this.pool.query<DeviceRow>(
      "SELECT * FROM device WHERE id = $1",
      [id],
    );
    return result.rows[0] ?? null;
  }

  async findLatestByDevice(deviceId: string): Promise<DeviceLatest | null> {
    const result = await this.pool.query<DeviceLatest>(
      `SELECT
         $1 AS device_id,
         (SELECT temperature FROM temperature WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_temperature,
         (SELECT pulse FROM pulse WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_pulse,
         (SELECT smoke FROM airquality WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_smoke,
         (SELECT propane FROM airquality WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_propane,
         (SELECT co2 FROM airquality WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_co2,
         (SELECT sound FROM soundlevel WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_sound,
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
  ): Promise<DeviceTrend> {
    const [temperature, airquality, pulse, position, soundlevel] =
      await Promise.all([
        this.pool.query<Pick<TemperatureRow, "temperature" | "created_at">>(
          `SELECT temperature, created_at FROM temperature
           WHERE device_id = $1 ORDER BY created_at DESC LIMIT $2`,
          [deviceId, limit],
        ),
        this.pool.query<
          Pick<AirQualityRow, "smoke" | "propane" | "co2" | "created_at">
        >(
          `SELECT smoke, propane, co2, created_at FROM airquality
           WHERE device_id = $1 ORDER BY created_at DESC LIMIT $2`,
          [deviceId, limit],
        ),
        this.pool.query<Pick<PulseRow, "pulse" | "created_at">>(
          `SELECT pulse, created_at FROM pulse
           WHERE device_id = $1 ORDER BY created_at DESC LIMIT $2`,
          [deviceId, limit],
        ),
        this.pool.query<
          Pick<PositionRow, "latitude" | "longitude" | "created_at">
        >(
          `SELECT latitude, longitude, created_at FROM position
           WHERE device_id = $1 ORDER BY created_at DESC LIMIT $2`,
          [deviceId, limit],
        ),
        this.pool.query<Pick<SoundLevelRow, "sound" | "created_at">>(
          `SELECT sound, created_at FROM soundlevel
           WHERE device_id = $1 ORDER BY created_at DESC LIMIT $2`,
          [deviceId, limit],
        ),
      ]);

    return {
      temperature: temperature.rows,
      airquality: airquality.rows,
      pulse: pulse.rows,
      position: position.rows,
      soundlevel: soundlevel.rows,
    };
  }

  async create(id: string): Promise<DeviceRow> {
    const result = await this.pool.query<DeviceRow>(
      "INSERT INTO device (id) VALUES ($1) RETURNING *",
      [id],
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error("Failed to insert device");
    }
    return row;
  }
}
