import { EventEmitter } from "events";
import type { Alert } from "../../types/alerts.js";

export type AlertListener = (alert: Alert) => void;

const ALERT_EVENT = "alert";

/**
 * In-process fan-out between the ingestion path and the live push transport.
 * Keeping the transport behind this seam means the write path never needs to
 * know whether anybody is listening.
 */
export class AlertBus {
  private readonly emitter = new EventEmitter();

  constructor(maxListeners = 0) {
    // 0 disables the warning: one listener per connected websocket client.
    this.emitter.setMaxListeners(maxListeners);
  }

  publish(alert: Alert): void {
    this.emitter.emit(ALERT_EVENT, alert);
  }

  /** Subscribes and returns an unsubscribe function (no leaked listeners). */
  subscribe(listener: AlertListener): () => void {
    this.emitter.on(ALERT_EVENT, listener);
    return () => {
      this.emitter.off(ALERT_EVENT, listener);
    };
  }

  listenerCount(): number {
    return this.emitter.listenerCount(ALERT_EVENT);
  }
}

export const alertBus = new AlertBus();

export default alertBus;
