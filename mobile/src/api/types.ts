/**
 * Local mirror of the API response shapes.
 *
 * ADAPTER SEAM: workstream 6 will publish a generated typed client from the
 * OpenAPI document. Until it lands these types are hand-written from the
 * documented REST responses; replacing them means re-exporting the generated
 * models here and deleting this file's contents.
 *
 * `pg` serialises DECIMAL columns as strings, so numeric-looking sensor fields
 * are typed as `string | null` and parsed with `toNumber()`.
 */

export interface Device {
  id: string;
}

export interface LoginResponse {
  message: string;
  token: string;
  device_id: string | null;
}

export interface DeviceLatestData {
  device_id: string;
  latest_temperature: string | null;
  latest_pulse: number | null;
  latest_smoke: string | null;
  latest_propane: string | null;
  latest_co2: string | null;
  latest_sound: number | null;
  latest_latitude: string | null;
  latest_longitude: string | null;
  latest_timestamp: string | null;
}

export interface TemperatureReading {
  temperature: string | null;
  created_at: string;
}

export interface AirQualityReading {
  smoke: string | null;
  propane: string | null;
  co2: string | null;
  created_at: string;
}

export interface PulseReading {
  pulse: number | null;
  created_at: string;
}

export interface PositionReading {
  latitude: string | null;
  longitude: string | null;
  created_at: string;
}

export interface SoundLevelReading {
  sound: number | null;
  created_at: string;
}

export interface DeviceTrend {
  device_id: string;
  trend: {
    temperature: TemperatureReading[];
    airquality: AirQualityReading[];
    pulse: PulseReading[];
    position: PositionReading[];
    soundlevel: SoundLevelReading[];
  };
}

/** Parses a DECIMAL-as-string (or number) column into a finite number. */
export function toNumber(
  value: string | number | null | undefined,
): number | null {
  if (value === null || value === undefined) return null;
  const parsed = typeof value === "number" ? value : Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
}
