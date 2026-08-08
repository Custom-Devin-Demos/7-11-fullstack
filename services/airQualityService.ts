import type { Pool } from "pg";
import {
  AirQualityRepository,
  type AirQualityLatest,
  type AirQualityTrendPoint,
  type CreateAirQualityInput,
} from "../repositories/airQualityRepository.js";
import type { AirQualityRow } from "../types/db.js";
import { HttpError } from "../types/http.js";
import { AlertService } from "./alerting/alertService.js";

export const TREND_LIMIT = 50;

export interface AirQualityTrend {
  device_id: string;
  trend: AirQualityTrendPoint[];
}

export class AirQualityService {
  private readonly repository: AirQualityRepository;
  private readonly alerts: AlertService;

  constructor(pool: Pool) {
    this.repository = new AirQualityRepository(pool);
    this.alerts = new AlertService(pool);
  }

  listReadings(): Promise<AirQualityRow[]> {
    return this.repository.findAll();
  }

  async getLatest(deviceId: string): Promise<AirQualityLatest> {
    const latest = await this.repository.findLatestByDevice(deviceId);
    if (!latest || latest.latest_timestamp === null) {
      throw new HttpError(404, `No data found for device '${deviceId}'`);
    }
    return latest;
  }

  async getTrend(deviceId: string): Promise<AirQualityTrend> {
    const trend = await this.repository.findTrendByDevice(
      deviceId,
      TREND_LIMIT,
    );
    if (trend.length === 0) {
      throw new HttpError(
        404,
        `No airquality trend found for device '${deviceId}'`,
      );
    }
    return { device_id: deviceId, trend };
  }

  async createReading(input: CreateAirQualityInput): Promise<AirQualityRow> {
    const reading = await this.repository.create(input);
    await this.alerts.processReading(
      "airquality",
      reading.device_id ?? input.device_id,
      { smoke: input.smoke, propane: input.propane, co2: input.co2 },
      reading.created_at,
    );
    return reading;
  }
}
