import type { Pool } from "pg";
import { getAlertingConfig } from "../../config/alerting.js";
import {
  AlertRepository,
  type AlertQuery,
  type AlertRow,
} from "../../repositories/alertRepository.js";
import {
  ALERT_PROTOCOL_VERSION,
  type Alert,
  type AlertSeverity,
  type Comparison,
  type SensorType,
} from "../../types/alerts.js";
import { alertBus, type AlertBus } from "./alertBus.js";
import {
  evaluateMetrics,
  evaluatePosition,
  type MetricValues,
} from "./alertEvaluator.js";

/** Maps a persisted row back onto the public wire format. */
export function rowToAlert(row: AlertRow): Alert {
  const createdAt = row.created_at.toISOString();
  return {
    version: ALERT_PROTOCOL_VERSION,
    id: `${row.sensor}:${row.rule}:${row.device_id ?? "unknown"}:${createdAt}`,
    severity: row.severity as AlertSeverity,
    device_id: row.device_id ?? "unknown",
    sensor: row.sensor as SensorType,
    rule: row.rule,
    metric: row.metric,
    value: Number(row.value),
    threshold: Number(row.threshold),
    comparison: row.comparison as Comparison,
    unit: row.unit,
    message: row.message,
    created_at: createdAt,
  };
}

/**
 * Evaluates readings on the write path, persists any resulting alerts and
 * publishes them to the live channel. Alert handling never fails an
 * ingestion: persistence errors are logged and the alert is still pushed.
 */
export class AlertService {
  private readonly repository: AlertRepository;

  constructor(
    pool: Pool,
    private readonly bus: AlertBus = alertBus,
  ) {
    this.repository = new AlertRepository(pool);
  }

  async processReading(
    sensor: Exclude<SensorType, "position">,
    deviceId: string,
    metrics: MetricValues,
    createdAt: Date,
  ): Promise<Alert[]> {
    if (!getAlertingConfig().enabled) {
      return [];
    }
    return this.emit(evaluateMetrics(sensor, deviceId, metrics, createdAt));
  }

  async processPosition(
    deviceId: string,
    latitude: number | null | undefined,
    longitude: number | null | undefined,
    createdAt: Date,
  ): Promise<Alert[]> {
    if (!getAlertingConfig().enabled) {
      return [];
    }
    return this.emit(
      evaluatePosition(deviceId, latitude, longitude, createdAt),
    );
  }

  listAlerts(query: AlertQuery): Promise<Alert[]> {
    return this.repository
      .find(query)
      .then((rows) => rows.map((row) => rowToAlert(row)));
  }

  private async emit(alerts: Alert[]): Promise<Alert[]> {
    for (const alert of alerts) {
      try {
        await this.repository.create(alert);
      } catch (error) {
        console.error("Failed to persist alert", alert.id, error);
      }
      this.bus.publish(alert);
    }
    return alerts;
  }
}

export default AlertService;
