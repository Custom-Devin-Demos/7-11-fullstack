import {
  getGeofenceFor,
  getRulesFor,
  type GeofenceConfig,
  type ThresholdRule,
} from "../../config/alerting.js";
import {
  ALERT_PROTOCOL_VERSION,
  type Alert,
  type AlertSeverity,
  type SensorType,
} from "../../types/alerts.js";

/** A reading reduced to the numeric metrics the rules are evaluated against. */
export type MetricValues = Record<string, number | null | undefined>;

const EARTH_RADIUS_METERS = 6_371_000;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Great-circle distance in metres between two WGS84 coordinates. */
export function distanceMeters(
  fromLatitude: number,
  fromLongitude: number,
  toLatitude: number,
  toLongitude: number,
): number {
  const dLat = toRadians(toLatitude - fromLatitude);
  const dLon = toRadians(toLongitude - fromLongitude);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(fromLatitude)) *
      Math.cos(toRadians(toLatitude)) *
      Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(a)));
}

function breaches(
  value: number,
  threshold: number,
  comparison: ThresholdRule["comparison"],
): boolean {
  return comparison === "above" ? value > threshold : value < threshold;
}

function severityFor(value: number, rule: ThresholdRule): AlertSeverity | null {
  if (breaches(value, rule.critical, rule.comparison)) {
    return "critical";
  }
  if (breaches(value, rule.warning, rule.comparison)) {
    return "warning";
  }
  return null;
}

function describe(
  rule: ThresholdRule,
  severity: AlertSeverity,
  deviceId: string,
  value: number,
  threshold: number,
): string {
  const unit = rule.unit ? ` ${rule.unit}` : "";
  const direction = rule.comparison === "above" ? "above" : "below";
  return `${severity.toUpperCase()}: ${rule.metric} on device '${deviceId}' is ${value}${unit}, ${direction} the ${severity} threshold of ${threshold}${unit}`;
}

function buildAlert(
  sensor: SensorType,
  deviceId: string,
  ruleId: string,
  rule: ThresholdRule,
  severity: AlertSeverity,
  value: number,
  createdAt: Date,
): Alert {
  const threshold = severity === "critical" ? rule.critical : rule.warning;
  const timestamp = createdAt.toISOString();
  return {
    version: ALERT_PROTOCOL_VERSION,
    id: `${sensor}:${ruleId}:${deviceId}:${timestamp}`,
    severity,
    device_id: deviceId,
    sensor,
    rule: ruleId,
    metric: rule.metric,
    value,
    threshold,
    comparison: rule.comparison,
    unit: rule.unit,
    message: describe(rule, severity, deviceId, value, threshold),
    created_at: timestamp,
  };
}

/**
 * Evaluates already-numeric metrics of a reading against the effective rules
 * for the device. Pure: no I/O, no side effects.
 */
export function evaluateMetrics(
  sensor: SensorType,
  deviceId: string,
  metrics: MetricValues,
  createdAt: Date,
): Alert[] {
  const alerts: Alert[] = [];

  for (const [ruleId, rule] of Object.entries(getRulesFor(sensor, deviceId))) {
    const value = metrics[rule.metric];
    if (value === null || value === undefined || !Number.isFinite(value)) {
      continue;
    }
    const severity = severityFor(value, rule);
    if (!severity) {
      continue;
    }
    alerts.push(
      buildAlert(sensor, deviceId, ruleId, rule, severity, value, createdAt),
    );
  }

  return alerts;
}

/** Rule id and metric name used for the geofence rule. */
export const GEOFENCE_RULE_ID = "geofence";
export const GEOFENCE_METRIC = "distance_from_center";

function geofenceRule(geofence: GeofenceConfig): ThresholdRule {
  return {
    metric: GEOFENCE_METRIC,
    comparison: "above",
    warning: geofence.warningRadiusMeters,
    critical: geofence.criticalRadiusMeters,
    unit: "m",
  };
}

/**
 * Geofence evaluation for the `position` sensor: alerts when a reading is
 * further from the configured centre than the warning/critical radius.
 * Returns no alerts when the device has no geofence configured.
 */
export function evaluatePosition(
  deviceId: string,
  latitude: number | null | undefined,
  longitude: number | null | undefined,
  createdAt: Date,
): Alert[] {
  const geofence = getGeofenceFor(deviceId);
  if (
    !geofence ||
    latitude === null ||
    latitude === undefined ||
    longitude === null ||
    longitude === undefined
  ) {
    return [];
  }

  const rule = geofenceRule(geofence);
  const distance = Math.round(
    distanceMeters(geofence.latitude, geofence.longitude, latitude, longitude),
  );
  const severity = severityFor(distance, rule);
  if (!severity) {
    return [];
  }

  return [
    buildAlert(
      "position",
      deviceId,
      GEOFENCE_RULE_ID,
      rule,
      severity,
      distance,
      createdAt,
    ),
  ];
}
