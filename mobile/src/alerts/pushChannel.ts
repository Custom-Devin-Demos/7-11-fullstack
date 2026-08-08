import type {
  Alert,
  AlertChannel,
  AlertChannelOptions,
  AlertMetric,
  AlertSeverity,
} from "./channel";
import { reconnectDelay } from "./channel";

const METRICS: AlertMetric[] = [
  "temperature",
  "pulse",
  "smoke",
  "propane",
  "co2",
  "sound",
];

const SEVERITIES: AlertSeverity[] = ["warning", "critical"];

interface RawAlert {
  id?: unknown;
  device_id?: unknown;
  deviceId?: unknown;
  metric?: unknown;
  value?: unknown;
  threshold?: unknown;
  severity?: unknown;
  message?: unknown;
  created_at?: unknown;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Parses a push-channel frame into an `Alert`. Deliberately tolerant: the exact
 * payload from workstream 5 is not frozen yet, so unknown frames are ignored
 * rather than crashing the alerts screen.
 */
export function parseAlertFrame(data: string): Alert | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(data);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;

  const raw = parsed as RawAlert;
  const deviceId =
    typeof raw.device_id === "string"
      ? raw.device_id
      : typeof raw.deviceId === "string"
        ? raw.deviceId
        : null;
  const metric =
    typeof raw.metric === "string" &&
    METRICS.includes(raw.metric as AlertMetric)
      ? (raw.metric as AlertMetric)
      : null;
  const value = asNumber(raw.value);
  if (deviceId === null || metric === null || value === null) return null;

  const severity =
    typeof raw.severity === "string" &&
    SEVERITIES.includes(raw.severity as AlertSeverity)
      ? (raw.severity as AlertSeverity)
      : "warning";
  const threshold = asNumber(raw.threshold) ?? value;
  const receivedAt =
    typeof raw.created_at === "string"
      ? raw.created_at
      : new Date().toISOString();

  return {
    id:
      typeof raw.id === "string"
        ? raw.id
        : `${deviceId}:${metric}:${receivedAt}`,
    deviceId,
    metric,
    value,
    threshold,
    severity,
    message:
      typeof raw.message === "string"
        ? raw.message
        : `${metric} at ${value} (threshold ${threshold})`,
    receivedAt,
  };
}

/**
 * Live alert channel backed by workstream 5's WebSocket push endpoint,
 * reconnecting with backoff when the connection drops. React Native has no
 * `EventSource`, so if workstream 5 ships SSE instead this file is where the
 * transport swap happens (a streaming-fetch reader), not the screens.
 */
export function createPushAlertChannel(
  url: string,
  options: AlertChannelOptions,
): AlertChannel {
  const { token, handlers } = options;
  const authedUrl = `${url}${url.includes("?") ? "&" : "?"}token=${encodeURIComponent(token)}`;

  let socket: WebSocket | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;
  let failures = 0;

  const teardown = () => {
    if (socket) {
      socket.onclose = null;
      socket.onerror = null;
      socket.close();
      socket = null;
    }
  };

  const retry = (detail: string) => {
    if (stopped) return;
    handlers.onStatus("offline", detail);
    teardown();
    timer = setTimeout(connect, reconnectDelay(failures++));
  };

  function connect() {
    if (stopped) return;
    handlers.onStatus("connecting");

    const ws = new WebSocket(authedUrl);
    socket = ws;

    ws.onopen = () => {
      failures = 0;
      handlers.onStatus("open");
    };
    ws.onmessage = (event: WebSocketMessageEvent) => {
      if (typeof event.data !== "string") return;
      const alert = parseAlertFrame(event.data);
      if (alert) handlers.onAlert(alert);
    };
    ws.onerror = () => {
      retry("Push channel error");
    };
    ws.onclose = (event: WebSocketCloseEvent) => {
      if (event.code === 4401 || event.code === 4403) {
        stopped = true;
        handlers.onStatus("offline", "Session expired");
        handlers.onAuthFailure("Session expired");
        return;
      }
      retry("Push channel closed");
    };
  }

  return {
    open() {
      stopped = false;
      failures = 0;
      connect();
    },
    close() {
      stopped = true;
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      teardown();
    },
  };
}
