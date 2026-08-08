export type AlertSeverity = "warning" | "critical";

export type AlertMetric =
  "temperature" | "pulse" | "smoke" | "propane" | "co2" | "sound";

export interface Alert {
  id: string;
  deviceId: string;
  metric: AlertMetric;
  value: number;
  threshold: number;
  severity: AlertSeverity;
  message: string;
  receivedAt: string;
}

export type ChannelStatus = "connecting" | "open" | "offline";

export interface AlertChannelHandlers {
  onAlert: (alert: Alert) => void;
  onStatus: (status: ChannelStatus, detail?: string) => void;
  /** Called when the channel is rejected with 401/403 so the app can sign out. */
  onAuthFailure: (message: string) => void;
}

/**
 * ADAPTER SEAM: the live-alert transport the UI depends on.
 *
 * Workstream 5 owns the real push channel (WebSocket/SSE). `createAlertChannel`
 * returns the push implementation when `EXPO_PUBLIC_ALERTS_URL` is configured
 * and otherwise falls back to deriving alerts from the documented REST
 * endpoints, so the screens never change.
 */
export interface AlertChannel {
  /** Starts (or restarts) the connection. */
  open(): void;
  /** Stops the connection and cancels any pending reconnect. */
  close(): void;
}

export interface AlertChannelOptions {
  token: string;
  deviceIds: string[];
  handlers: AlertChannelHandlers;
}

export const RECONNECT_DELAYS_MS = [1000, 2000, 5000, 10000] as const;

export function reconnectDelay(attempt: number): number {
  const index = Math.min(attempt, RECONNECT_DELAYS_MS.length - 1);
  return RECONNECT_DELAYS_MS[index] ?? 10000;
}
