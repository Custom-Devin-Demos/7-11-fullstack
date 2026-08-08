export const DEFAULT_API_BASE_URL = "http://localhost:8000";

function normalize(url: string): string {
  return url.replace(/\/+$/, "");
}

/**
 * API base URL, configurable via the `EXPO_PUBLIC_API_BASE_URL` env var
 * (read from `mobile/.env` by Expo, or from the shell environment).
 */
export const API_BASE_URL = normalize(
  process.env.EXPO_PUBLIC_API_BASE_URL ?? DEFAULT_API_BASE_URL,
);

/**
 * Push channel URL for live alerts (workstream 5). When unset the app falls
 * back to the REST polling alert channel.
 */
export const ALERTS_CHANNEL_URL = process.env.EXPO_PUBLIC_ALERTS_URL ?? null;

export const ALERTS_POLL_INTERVAL_MS = Number(
  process.env.EXPO_PUBLIC_ALERTS_POLL_MS ?? 5000,
);

/** Thresholds used by the fallback alert channel to derive alerts. */
export const ALERT_THRESHOLDS = {
  temperature: { warning: 24, critical: 28 },
  pulse: { warning: 100, critical: 120 },
  smoke: { warning: 140, critical: 180 },
  propane: { warning: 90, critical: 120 },
  co2: { warning: 500, critical: 800 },
  sound: { warning: 50, critical: 70 },
} as const;
