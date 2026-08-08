import type { NextFunction, Request, Response } from "express";
import {
  getAlertingConfig,
  getGeofenceFor,
  getRulesFor,
} from "../config/alerting.js";
import { AlertService } from "../services/alerting/alertService.js";
import {
  ALERT_PROTOCOL_VERSION,
  SENSOR_TYPES,
  type AlertSeverity,
  type SensorType,
} from "../types/alerts.js";
import { HttpError } from "../types/http.js";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

function parseLimit(raw: unknown): number {
  if (typeof raw !== "string") {
    return DEFAULT_LIMIT;
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) {
    throw new HttpError(400, "limit must be a positive integer");
  }
  return Math.min(value, MAX_LIMIT);
}

function parseSeverity(raw: unknown): AlertSeverity | undefined {
  if (raw === undefined) {
    return undefined;
  }
  if (raw === "warning" || raw === "critical") {
    return raw;
  }
  throw new HttpError(400, "severity must be 'warning' or 'critical'");
}

function parseSensor(raw: unknown): SensorType | undefined {
  if (raw === undefined) {
    return undefined;
  }
  if (
    typeof raw === "string" &&
    (SENSOR_TYPES as readonly string[]).includes(raw)
  ) {
    return raw as SensorType;
  }
  throw new HttpError(400, `sensor must be one of ${SENSOR_TYPES.join(", ")}`);
}

function handle(err: unknown, res: Response, next: NextFunction): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ message: err.message });
    return;
  }
  next(err);
}

/** Alert history. Non-admin tokens only ever see their own device. */
export async function listAlerts(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const ownDevice = req.user?.device_id ?? null;
    const isAdmin = req.user?.role === "admin";
    const requested =
      typeof req.query.device_id === "string" ? req.query.device_id : undefined;

    if (
      !isAdmin &&
      ownDevice !== null &&
      requested &&
      requested !== ownDevice
    ) {
      throw new HttpError(403, "Not authorized to read alerts for that device");
    }

    const deviceId = isAdmin
      ? requested
      : (requested ?? ownDevice ?? undefined);

    const alerts = await new AlertService(req.pool).listAlerts({
      deviceId,
      severity: parseSeverity(req.query.severity),
      sensor: parseSensor(req.query.sensor),
      limit: parseLimit(req.query.limit),
    });

    res.status(200).json({ version: ALERT_PROTOCOL_VERSION, alerts });
  } catch (err) {
    handle(err, res, next);
  }
}

/** Effective threshold configuration, so clients can display the rules. */
export function getAlertConfig(req: Request, res: Response): void {
  const deviceId =
    typeof req.query.device_id === "string"
      ? req.query.device_id
      : (req.user?.device_id ?? null);

  const rules = Object.fromEntries(
    SENSOR_TYPES.map((sensor) => [
      sensor,
      deviceId === null
        ? getAlertingConfig().rules[sensor]
        : getRulesFor(sensor, deviceId),
    ]),
  );

  res.status(200).json({
    version: ALERT_PROTOCOL_VERSION,
    enabled: getAlertingConfig().enabled,
    device_id: deviceId,
    rules,
    geofence:
      deviceId === null
        ? getAlertingConfig().geofence
        : getGeofenceFor(deviceId),
  });
}
