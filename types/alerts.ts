/**
 * Wire format for the alerting engine.
 *
 * Every message pushed over the live channel carries `version`, so clients
 * (including the mobile app) can reject or adapt to future changes. Bump
 * ALERT_PROTOCOL_VERSION whenever an existing field changes meaning or is
 * removed; adding optional fields is backwards compatible.
 */
export const ALERT_PROTOCOL_VERSION = 1;

export type SensorType =
  "airquality" | "temperature" | "soundlevel" | "pulse" | "position";

export const SENSOR_TYPES: readonly SensorType[] = [
  "airquality",
  "temperature",
  "soundlevel",
  "pulse",
  "position",
];

/** Severity ordered from least to most urgent. */
export type AlertSeverity = "warning" | "critical";

/** Whether a rule fires when the value goes above or below its threshold. */
export type Comparison = "above" | "below";

export interface Alert {
  /** Equals ALERT_PROTOCOL_VERSION at the time the alert was produced. */
  version: number;
  /** Stable id: `${sensor}:${metric}:${device_id}:${created_at}`. */
  id: string;
  severity: AlertSeverity;
  device_id: string;
  sensor: SensorType;
  /** Rule identifier, e.g. `temperature_high`. */
  rule: string;
  /** Measured quantity, e.g. `temperature`, `co2`, `distance_from_center`. */
  metric: string;
  value: number;
  threshold: number;
  comparison: Comparison;
  unit: string | null;
  message: string;
  /** ISO 8601 timestamp of the reading that triggered the alert. */
  created_at: string;
}

/** Messages a client may send to the live channel. */
export type ClientMessage =
  | { type: "subscribe"; device_ids: string[] }
  | { type: "unsubscribe"; device_ids: string[] }
  | { type: "ping" };

/** Messages the server pushes over the live channel. */
export type ServerMessage =
  | {
      version: number;
      type: "welcome";
      /** `all` may subscribe to any device, `device` only to its own. */
      scope: "all" | "device";
      device_ids: string[];
    }
  | { version: number; type: "subscribed"; device_ids: string[] }
  | { version: number; type: "alert"; alert: Alert }
  | { version: number; type: "error"; message: string }
  | { version: number; type: "pong" };

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === "string")
  );
}

/** Narrows untrusted JSON received from a client into a ClientMessage. */
export function parseClientMessage(raw: string): ClientMessage | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (typeof parsed !== "object" || parsed === null) {
    return null;
  }

  const record = parsed as Record<string, unknown>;
  const type = record.type;

  if (type === "ping") {
    return { type: "ping" };
  }

  if (type === "subscribe" || type === "unsubscribe") {
    const deviceIds = record.device_ids;
    if (!isStringArray(deviceIds)) {
      return null;
    }
    return { type, device_ids: deviceIds };
  }

  return null;
}
