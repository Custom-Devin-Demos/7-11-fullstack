import type { Pool } from "pg";
import {
  SensorReadingRepository,
  type CreatePositionInput,
  type CreatePulseInput,
  type CreateSoundInput,
  type CreateTemperatureInput,
} from "../repositories/sensorReadingRepository.js";
import type {
  PositionRow,
  PulseRow,
  SoundLevelRow,
  TemperatureRow,
} from "../types/db.js";
import { HttpError } from "../types/http.js";
import { AlertService } from "./alerting/alertService.js";

/**
 * Write path for the sensor resources that do not have their own slice yet.
 * It exists so threshold evaluation happens in the service layer instead of
 * inside `api/routes/*`.
 */
export class SensorIngestService {
  private readonly repository: SensorReadingRepository;
  private readonly alerts: AlertService;

  constructor(pool: Pool) {
    this.repository = new SensorReadingRepository(pool);
    this.alerts = new AlertService(pool);
  }

  async createTemperature(
    input: CreateTemperatureInput,
  ): Promise<TemperatureRow> {
    const row = await this.repository.createTemperature(
      this.requireDevice(input),
    );
    await this.alerts.processReading(
      "temperature",
      row.device_id ?? input.device_id,
      { temperature: input.temperature },
      row.created_at,
    );
    return row;
  }

  async createSound(input: CreateSoundInput): Promise<SoundLevelRow> {
    const row = await this.repository.createSound(this.requireDevice(input));
    await this.alerts.processReading(
      "soundlevel",
      row.device_id ?? input.device_id,
      { sound: input.sound },
      row.created_at,
    );
    return row;
  }

  async createPulse(input: CreatePulseInput): Promise<PulseRow> {
    const row = await this.repository.createPulse(this.requireDevice(input));
    await this.alerts.processReading(
      "pulse",
      row.device_id ?? input.device_id,
      { pulse: input.pulse },
      row.created_at,
    );
    return row;
  }

  async createPosition(input: CreatePositionInput): Promise<PositionRow> {
    const row = await this.repository.createPosition(this.requireDevice(input));
    await this.alerts.processPosition(
      row.device_id ?? input.device_id,
      input.latitude,
      input.longitude,
      row.created_at,
    );
    return row;
  }

  private requireDevice<T extends { device_id: string }>(input: T): T {
    if (!input.device_id) {
      throw new HttpError(400, "device_id is required");
    }
    return input;
  }
}

export default SensorIngestService;
