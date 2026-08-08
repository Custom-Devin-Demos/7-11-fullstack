import { api, ApiError } from "../api/client";
import { toNumber } from "../api/types";
import type { DeviceLatestData } from "../api/types";
import { ALERT_THRESHOLDS, ALERTS_POLL_INTERVAL_MS } from "../config";
import type {
  Alert,
  AlertChannel,
  AlertChannelOptions,
  AlertMetric,
  AlertSeverity,
} from "./channel";
import { reconnectDelay } from "./channel";

const METRICS: { metric: AlertMetric; field: keyof DeviceLatestData }[] = [
  { metric: "temperature", field: "latest_temperature" },
  { metric: "pulse", field: "latest_pulse" },
  { metric: "smoke", field: "latest_smoke" },
  { metric: "propane", field: "latest_propane" },
  { metric: "co2", field: "latest_co2" },
  { metric: "sound", field: "latest_sound" },
];

function classify(
  metric: AlertMetric,
  value: number,
): { severity: AlertSeverity; threshold: number } | null {
  const { warning, critical } = ALERT_THRESHOLDS[metric];
  if (value >= critical) return { severity: "critical", threshold: critical };
  if (value >= warning) return { severity: "warning", threshold: warning };
  return null;
}

function alertsFor(latest: DeviceLatestData): Alert[] {
  const receivedAt = new Date().toISOString();
  const stamp = latest.latest_timestamp ?? receivedAt;

  return METRICS.flatMap(({ metric, field }) => {
    const raw = latest[field];
    const value = toNumber(
      typeof raw === "string" || typeof raw === "number" ? raw : null,
    );
    if (value === null) return [];

    const level = classify(metric, value);
    if (!level) return [];

    return [
      {
        id: `${latest.device_id}:${metric}:${stamp}`,
        deviceId: latest.device_id,
        metric,
        value,
        threshold: level.threshold,
        severity: level.severity,
        message: `${metric} at ${value} (threshold ${level.threshold})`,
        receivedAt,
      },
    ];
  });
}

/**
 * Fallback live-alert channel: polls `GET /api/device/:id/latest-data` and
 * derives threshold alerts locally. Replaced by workstream 5's push channel as
 * soon as `EXPO_PUBLIC_ALERTS_URL` is configured.
 */
export function createPollingAlertChannel(
  options: AlertChannelOptions,
): AlertChannel {
  const { token, deviceIds, handlers } = options;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;
  let failures = 0;
  const seen = new Set<string>();

  const schedule = (delay: number) => {
    if (stopped) return;
    timer = setTimeout(() => {
      void tick();
    }, delay);
  };

  const tick = async () => {
    if (stopped) return;

    try {
      const snapshots = await Promise.all(
        deviceIds.map((id) => api.getLatestData(token, id)),
      );

      if (stopped) return;
      failures = 0;
      handlers.onStatus("open");

      for (const snapshot of snapshots) {
        if (!snapshot) continue;
        for (const alert of alertsFor(snapshot)) {
          if (seen.has(alert.id)) continue;
          seen.add(alert.id);
          handlers.onAlert(alert);
        }
      }

      schedule(ALERTS_POLL_INTERVAL_MS);
    } catch (err) {
      if (stopped) return;

      if (err instanceof ApiError && err.isAuthFailure) {
        stopped = true;
        handlers.onStatus("offline", err.message);
        handlers.onAuthFailure(err.message);
        return;
      }

      const detail = err instanceof Error ? err.message : "Unknown error";
      handlers.onStatus("offline", detail);
      schedule(reconnectDelay(failures++));
    }
  };

  return {
    open() {
      stopped = false;
      handlers.onStatus("connecting");
      void tick();
    },
    close() {
      stopped = true;
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    },
  };
}
