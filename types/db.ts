export interface CompanyRow {
  id: number;
  company_name: string | null;
}

export interface DeviceRow {
  id: string;
}

export interface UserRow {
  id: number;
  company_id: number | null;
  firstname: string | null;
  surname: string | null;
  password_hash: string | null;
  email: string | null;
  phonenumber: number | null;
  device_id: string | null;
  role: string | null;
}

export type PublicUser = Omit<UserRow, "password_hash">;

export interface SensorReadingRow {
  id: number;
  device_id: string | null;
  created_at: Date;
}

export interface AirQualityRow extends SensorReadingRow {
  smoke: string | null;
  propane: string | null;
  co2: string | null;
}

export interface TemperatureRow extends SensorReadingRow {
  temperature: string | null;
}

export interface SoundLevelRow extends SensorReadingRow {
  sound: number | null;
}

export interface PositionRow extends SensorReadingRow {
  latitude: string | null;
  longitude: string | null;
}

export interface PulseRow extends SensorReadingRow {
  pulse: number | null;
}
