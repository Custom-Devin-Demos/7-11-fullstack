import { ALERTS_CHANNEL_URL } from "../config";
import type { AlertChannel, AlertChannelOptions } from "./channel";
import { createPollingAlertChannel } from "./pollingChannel";
import { createPushAlertChannel } from "./pushChannel";

export type {
  Alert,
  AlertChannel,
  AlertSeverity,
  ChannelStatus,
} from "./channel";

export interface AlertChannelInfo {
  channel: AlertChannel;
  /** `true` while running on the REST fallback instead of a real push channel. */
  isFallback: boolean;
}

/**
 * Returns workstream 5's push channel when `EXPO_PUBLIC_ALERTS_URL` is set,
 * otherwise the REST polling fallback.
 */
export function createAlertChannel(
  options: AlertChannelOptions,
): AlertChannelInfo {
  if (ALERTS_CHANNEL_URL) {
    return {
      channel: createPushAlertChannel(ALERTS_CHANNEL_URL, options),
      isFallback: false,
    };
  }
  return { channel: createPollingAlertChannel(options), isFallback: true };
}
