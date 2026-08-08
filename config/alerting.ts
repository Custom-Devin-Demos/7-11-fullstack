import dotenv from "dotenv";
import type { AlertSeverity, Comparison, SensorType } from "../types/alerts.js";
import { SENSOR_TYPES } from "../types/alerts.js";

dotenv.config();

/**
 * A single threshold rule. `warning` and `critical` are compared with the
 * measured value using `comparison`; the most severe match wins.
 */
export interface ThresholdRule {
  metric: string;
  comparison: Comparison;
  warning: number;
  critical: number;
  unit: string | null;
}

/**
 * Geofence for the `position` sensor. The rule is deliberately simple: the
 * great-circle distance between a reading and (`latitude`, `longitude`) is
 * treated as the metric `distance_from_center`, and the two radii act as the
 * warning/critical thresholds. Disabled unless a centre is configured.
 */
export interface GeofenceConfig {
  latitude: number;
  longitude: number;
  warningRadiusMeters: number;
  criticalRadiusMeters: number;
}

/** Rules for one sensor type, keyed by rule id. */
export type SensorRules = Record<string, ThresholdRule>;

export interface AlertingScope {
  rules: Record<SensorType, SensorRules>;
  geofence: GeofenceConfig | null;
}

export interface AlertingConfig extends AlertingScope {
  /** Per-device overrides merged on top of the defaults. */
  devices: Record<string, AlertingScope>;
  /** When false, no evaluation happens on the write path. */
  enabled: boolean;
}

const DEFAULT_RULES: Record<SensorType, SensorRules> = {
  airquality: {
    smoke: {
      metric: "smoke",
      comparison: "above",
      warning: 50,
      critical: 100,
      unit: "ppm",
    },
    propane: {
      metric: "propane",
      comparison: "above",
      warning: 300,
      critical: 600,
      unit: "ppm",
    },
    co2: {
      metric: "co2",
      comparison: "above",
      warning: 1000,
      critical: 2000,
      unit: "ppm",
    },
  },
  temperature: {
    temperature_high: {
      metric: "temperature",
      comparison: "above",
      warning: 35,
      critical: 45,
      unit: "C",
    },
    temperature_low: {
      metric: "temperature",
      comparison: "below",
      warning: 5,
      critical: -5,
      unit: "C",
    },
  },
  soundlevel: {
    sound: {
      metric: "sound",
      comparison: "above",
      warning: 85,
      critical: 100,
      unit: "dB",
    },
  },
  pulse: {
    pulse_high: {
      metric: "pulse",
      comparison: "above",
      warning: 120,
      critical: 160,
      unit: "bpm",
    },
    pulse_low: {
      metric: "pulse",
      comparison: "below",
      warning: 50,
      critical: 40,
      unit: "bpm",
    },
  },
  position: {},
};

export const SEVERITY_ORDER: Record<AlertSeverity, number> = {
  warning: 1,
  critical: 2,
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function isSensorType(value: string): value is SensorType {
  return (SENSOR_TYPES as readonly string[]).includes(value);
}

function cloneRules(
  rules: Record<SensorType, SensorRules>,
): Record<SensorType, SensorRules> {
  const clone = {} as Record<SensorType, SensorRules>;
  for (const sensor of SENSOR_TYPES) {
    const sensorRules: SensorRules = {};
    for (const [id, rule] of Object.entries(rules[sensor])) {
      sensorRules[id] = { ...rule };
    }
    clone[sensor] = sensorRules;
  }
  return clone;
}

function parseGeofence(value: unknown): GeofenceConfig | null {
  const record = asRecord(value);
  if (!record) {
    return null;
  }
  const latitude = asNumber(record.latitude);
  const longitude = asNumber(record.longitude);
  if (latitude === null || longitude === null) {
    return null;
  }
  return {
    latitude,
    longitude,
    warningRadiusMeters: asNumber(record.warningRadiusMeters) ?? 500,
    criticalRadiusMeters: asNumber(record.criticalRadiusMeters) ?? 2000,
  };
}

/** Applies a partial override (`{ sensor: { ruleId: { warning: 10 } } }`). */
function applyRuleOverrides(
  target: Record<SensorType, SensorRules>,
  overrides: unknown,
): void {
  const bySensor = asRecord(overrides);
  if (!bySensor) {
    return;
  }

  for (const [sensor, rawRules] of Object.entries(bySensor)) {
    if (!isSensorType(sensor)) {
      continue;
    }
    const rules = asRecord(rawRules);
    if (!rules) {
      continue;
    }

    for (const [ruleId, rawRule] of Object.entries(rules)) {
      const patch = asRecord(rawRule);
      if (!patch) {
        continue;
      }

      const existing = target[sensor][ruleId];
      const metric =
        typeof patch.metric === "string" ? patch.metric : existing?.metric;
      const comparison =
        patch.comparison === "above" || patch.comparison === "below"
          ? patch.comparison
          : existing?.comparison;
      const warning = asNumber(patch.warning) ?? existing?.warning;
      const critical = asNumber(patch.critical) ?? existing?.critical;

      if (
        metric === undefined ||
        comparison === undefined ||
        warning === undefined ||
        critical === undefined
      ) {
        // Not enough information to define a brand new rule; ignore it.
        continue;
      }

      target[sensor][ruleId] = {
        metric,
        comparison,
        warning,
        critical,
        unit:
          typeof patch.unit === "string"
            ? patch.unit
            : (existing?.unit ?? null),
      };
    }
  }
}

function parseScope(value: unknown, base: AlertingScope): AlertingScope {
  const record = asRecord(value);
  const rules = cloneRules(base.rules);
  if (!record) {
    return { rules, geofence: base.geofence };
  }
  applyRuleOverrides(rules, record.rules);
  return {
    rules,
    geofence:
      record.geofence === undefined
        ? base.geofence
        : parseGeofence(record.geofence),
  };
}

function buildConfig(): AlertingConfig {
  const base: AlertingScope = {
    rules: cloneRules(DEFAULT_RULES),
    geofence: null,
  };

  let raw: unknown;
  const source = process.env.ALERT_THRESHOLDS;
  if (source) {
    try {
      raw = JSON.parse(source);
    } catch {
      throw new Error("ALERT_THRESHOLDS is not valid JSON");
    }
  }

  const record = asRecord(raw);
  const globalScope = parseScope(record, base);

  const devices: Record<string, AlertingScope> = {};
  const deviceOverrides = asRecord(record?.devices);
  if (deviceOverrides) {
    for (const [deviceId, override] of Object.entries(deviceOverrides)) {
      devices[deviceId] = parseScope(override, globalScope);
    }
  }

  return {
    ...globalScope,
    devices,
    enabled: process.env.ALERTING_ENABLED !== "false",
  };
}

let cached: AlertingConfig | undefined;

export function getAlertingConfig(): AlertingConfig {
  if (!cached) {
    cached = buildConfig();
  }
  return cached;
}

/** Test helper: forces the next getAlertingConfig() to re-read the env. */
export function resetAlertingConfig(): void {
  cached = undefined;
}

/** Effective rules for a sensor type, taking per-device overrides into account. */
export function getRulesFor(sensor: SensorType, deviceId: string): SensorRules {
  const config = getAlertingConfig();
  const scope = config.devices[deviceId] ?? config;
  return scope.rules[sensor];
}

/** Effective geofence for a device, or null when geofencing is not configured. */
export function getGeofenceFor(deviceId: string): GeofenceConfig | null {
  const config = getAlertingConfig();
  return (config.devices[deviceId] ?? config).geofence;
}
