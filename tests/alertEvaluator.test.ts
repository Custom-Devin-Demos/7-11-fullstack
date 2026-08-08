import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getRulesFor, resetAlertingConfig } from "../config/alerting.js";
import {
  distanceMeters,
  evaluateMetrics,
  evaluatePosition,
} from "../services/alerting/alertEvaluator.js";
import { ALERT_PROTOCOL_VERSION } from "../types/alerts.js";

const CREATED_AT = new Date("2026-01-01T00:00:00.000Z");

function withThresholds(config: unknown): void {
  process.env.ALERT_THRESHOLDS = JSON.stringify(config);
  resetAlertingConfig();
}

beforeEach(() => {
  delete process.env.ALERT_THRESHOLDS;
  resetAlertingConfig();
});

afterEach(() => {
  delete process.env.ALERT_THRESHOLDS;
  resetAlertingConfig();
});

describe("evaluateMetrics", () => {
  it("produces no alerts for readings inside the thresholds", () => {
    expect(
      evaluateMetrics(
        "airquality",
        "device-1",
        { smoke: 1, propane: 2, co2: 400 },
        CREATED_AT,
      ),
    ).toEqual([]);
  });

  it("carries severity, device, sensor, value, threshold and timestamp", () => {
    const [alert] = evaluateMetrics(
      "temperature",
      "device-1",
      { temperature: 40 },
      CREATED_AT,
    );

    expect(alert).toMatchObject({
      version: ALERT_PROTOCOL_VERSION,
      severity: "warning",
      device_id: "device-1",
      sensor: "temperature",
      rule: "temperature_high",
      metric: "temperature",
      value: 40,
      threshold: 35,
      comparison: "above",
      unit: "C",
      created_at: CREATED_AT.toISOString(),
    });
  });

  it("escalates to critical past the critical threshold", () => {
    const [alert] = evaluateMetrics(
      "temperature",
      "device-1",
      { temperature: 60 },
      CREATED_AT,
    );
    expect(alert?.severity).toBe("critical");
    expect(alert?.threshold).toBe(45);
  });

  it("supports below-thresholds", () => {
    const alerts = evaluateMetrics(
      "pulse",
      "device-1",
      { pulse: 38 },
      CREATED_AT,
    );
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      rule: "pulse_low",
      severity: "critical",
      comparison: "below",
    });
  });

  it("ignores missing metrics", () => {
    expect(
      evaluateMetrics("soundlevel", "device-1", { sound: null }, CREATED_AT),
    ).toEqual([]);
    expect(evaluateMetrics("soundlevel", "device-1", {}, CREATED_AT)).toEqual(
      [],
    );
  });

  it("raises one alert per breaching metric", () => {
    const alerts = evaluateMetrics(
      "airquality",
      "device-1",
      { smoke: 120, propane: 1, co2: 3000 },
      CREATED_AT,
    );
    expect(alerts.map((alert) => alert.rule).sort()).toEqual(["co2", "smoke"]);
    expect(alerts.every((alert) => alert.severity === "critical")).toBe(true);
  });

  it("honours global threshold overrides", () => {
    withThresholds({
      rules: { soundlevel: { sound: { warning: 10, critical: 20 } } },
    });

    const [alert] = evaluateMetrics(
      "soundlevel",
      "device-1",
      { sound: 15 },
      CREATED_AT,
    );
    expect(alert).toMatchObject({ severity: "warning", threshold: 10 });
    expect(getRulesFor("soundlevel", "device-1").sound?.unit).toBe("dB");
  });

  it("honours per-device threshold overrides", () => {
    withThresholds({
      devices: {
        "device-quiet": {
          rules: { soundlevel: { sound: { warning: 30, critical: 40 } } },
        },
      },
    });

    expect(
      evaluateMetrics("soundlevel", "device-1", { sound: 35 }, CREATED_AT),
    ).toEqual([]);
    expect(
      evaluateMetrics("soundlevel", "device-quiet", { sound: 35 }, CREATED_AT),
    ).toHaveLength(1);
  });

  it("rejects invalid override JSON", () => {
    process.env.ALERT_THRESHOLDS = "{not json";
    resetAlertingConfig();
    expect(() =>
      evaluateMetrics("pulse", "device-1", { pulse: 10 }, CREATED_AT),
    ).toThrow(/ALERT_THRESHOLDS/);
  });
});

describe("evaluatePosition", () => {
  const geofence = {
    latitude: 59.3293,
    longitude: 18.0686,
    warningRadiusMeters: 500,
    criticalRadiusMeters: 2000,
  };

  it("is a no-op when no geofence is configured", () => {
    expect(evaluatePosition("device-1", 0, 0, CREATED_AT)).toEqual([]);
  });

  it("stays quiet inside the warning radius", () => {
    withThresholds({ geofence });
    expect(evaluatePosition("device-1", 59.3295, 18.0688, CREATED_AT)).toEqual(
      [],
    );
  });

  it("alerts with the distance as the metric when outside the radius", () => {
    withThresholds({ geofence });
    // ~1.1 km north of the centre: past the 500 m warning radius.
    const [alert] = evaluatePosition("device-1", 59.3393, 18.0686, CREATED_AT);
    expect(alert).toMatchObject({
      sensor: "position",
      rule: "geofence",
      metric: "distance_from_center",
      comparison: "above",
      severity: "warning",
      threshold: 500,
      unit: "m",
    });
    expect(alert?.value).toBeGreaterThan(500);
  });

  it("escalates far-away positions to critical", () => {
    withThresholds({ geofence });
    const [alert] = evaluatePosition("device-1", 60.5, 18.0686, CREATED_AT);
    expect(alert?.severity).toBe("critical");
  });
});

describe("distanceMeters", () => {
  it("measures a known distance", () => {
    // Stockholm -> Uppsala is roughly 63 km.
    const distance = distanceMeters(59.3293, 18.0686, 59.8586, 17.6389);
    expect(distance).toBeGreaterThan(60_000);
    expect(distance).toBeLessThan(70_000);
  });
});
