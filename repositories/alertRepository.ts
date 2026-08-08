import type { Pool } from "pg";
import type { Alert, AlertSeverity, SensorType } from "../types/alerts.js";

export interface AlertRow {
  id: number;
  device_id: string | null;
  sensor: string;
  rule: string;
  metric: string;
  severity: string;
  value: string;
  threshold: string;
  comparison: string;
  unit: string | null;
  message: string;
  created_at: Date;
}

export interface AlertQuery {
  deviceId?: string | undefined;
  severity?: AlertSeverity | undefined;
  sensor?: SensorType | undefined;
  limit: number;
}

export class AlertRepository {
  constructor(private readonly pool: Pool) {}

  async create(alert: Alert): Promise<AlertRow | null> {
    const result = await this.pool.query<AlertRow>(
      `INSERT INTO alert (device_id, sensor, rule, metric, severity, value, threshold, comparison, unit, message, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
      [
        alert.device_id,
        alert.sensor,
        alert.rule,
        alert.metric,
        alert.severity,
        alert.value,
        alert.threshold,
        alert.comparison,
        alert.unit,
        alert.message,
        alert.created_at,
      ],
    );
    return result.rows[0] ?? null;
  }

  async find(query: AlertQuery): Promise<AlertRow[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (query.deviceId !== undefined) {
      params.push(query.deviceId);
      conditions.push(`device_id = $${params.length}`);
    }
    if (query.severity !== undefined) {
      params.push(query.severity);
      conditions.push(`severity = $${params.length}`);
    }
    if (query.sensor !== undefined) {
      params.push(query.sensor);
      conditions.push(`sensor = $${params.length}`);
    }

    params.push(query.limit);
    const where =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const result = await this.pool.query<AlertRow>(
      `SELECT * FROM alert ${where} ORDER BY created_at DESC, id DESC LIMIT $${params.length}`,
      params,
    );
    return result.rows;
  }
}
