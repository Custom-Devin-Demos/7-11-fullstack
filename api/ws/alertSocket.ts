import type { IncomingMessage, Server } from "http";
import type { Duplex } from "stream";
import jwt from "jsonwebtoken";
import { WebSocketServer, type RawData, type WebSocket } from "ws";
import { getConfig } from "../../config/env.js";
import { alertBus, type AlertBus } from "../../services/alerting/alertBus.js";
import {
  ALERT_PROTOCOL_VERSION,
  parseClientMessage,
  type Alert,
  type ServerMessage,
} from "../../types/alerts.js";
import type { AuthPayload } from "../../types/http.js";

export const ALERT_SOCKET_PATH = "/ws/alerts";

const HEARTBEAT_INTERVAL_MS = 30_000;

interface Subscriber {
  socket: WebSocket;
  user: AuthPayload;
  /** Empty means "no devices yet"; the client must subscribe explicitly. */
  deviceIds: Set<string>;
  alive: boolean;
}

/** Admins (and tokens without a device) may listen to every device. */
function canSubscribeToAll(user: AuthPayload): boolean {
  return user.role === "admin" || user.device_id === null;
}

function extractToken(request: IncomingMessage): string | null {
  const header = request.headers.authorization;
  if (header) {
    const [scheme, value] = header.split(" ");
    if (scheme?.toLowerCase() === "bearer" && value) {
      return value;
    }
  }

  const url = new URL(request.url ?? "", "http://localhost");
  return url.searchParams.get("token");
}

/**
 * Verifies a JWT with the same secret and payload shape as
 * controllers/middleware/verifyJWT.ts.
 */
export function authenticateToken(token: string): AuthPayload | null {
  try {
    const payload = jwt.verify(token, getConfig().jwtSecret);
    if (typeof payload === "string") {
      return null;
    }
    return payload as AuthPayload;
  } catch {
    return null;
  }
}

function decode(raw: RawData): string {
  if (Array.isArray(raw)) {
    return Buffer.concat(raw).toString("utf8");
  }
  return Buffer.from(raw as Buffer).toString("utf8");
}

function send(socket: WebSocket, message: ServerMessage): void {
  if (socket.readyState === socket.OPEN) {
    socket.send(JSON.stringify(message));
  }
}

export interface AlertSocket {
  /** Number of currently connected subscribers. */
  clientCount(): number;
  close(): Promise<void>;
}

/**
 * Attaches the live alert channel to an existing HTTP server.
 *
 * WebSocket (rather than SSE) is used because clients talk back: they send
 * subscribe/unsubscribe frames to change which devices they follow over a
 * single connection.
 */
export function attachAlertSocket(
  server: Server,
  bus: AlertBus = alertBus,
): AlertSocket {
  const wss = new WebSocketServer({ noServer: true });
  const subscribers = new Map<WebSocket, Subscriber>();

  const unsubscribeFromBus = bus.subscribe((alert: Alert) => {
    for (const subscriber of subscribers.values()) {
      if (subscriber.deviceIds.has(alert.device_id)) {
        send(subscriber.socket, {
          version: ALERT_PROTOCOL_VERSION,
          type: "alert",
          alert,
        });
      }
    }
  });

  const heartbeat = setInterval(() => {
    for (const subscriber of subscribers.values()) {
      if (!subscriber.alive) {
        subscriber.socket.terminate();
        continue;
      }
      subscriber.alive = false;
      subscriber.socket.ping();
    }
  }, HEARTBEAT_INTERVAL_MS);
  heartbeat.unref();

  function handleSubscription(
    subscriber: Subscriber,
    deviceIds: string[],
    add: boolean,
  ): void {
    const allowAll = canSubscribeToAll(subscriber.user);

    for (const deviceId of deviceIds) {
      if (!add) {
        subscriber.deviceIds.delete(deviceId);
        continue;
      }
      if (!allowAll && deviceId !== subscriber.user.device_id) {
        send(subscriber.socket, {
          version: ALERT_PROTOCOL_VERSION,
          type: "error",
          message: `Not authorized to subscribe to device '${deviceId}'`,
        });
        continue;
      }
      subscriber.deviceIds.add(deviceId);
    }

    send(subscriber.socket, {
      version: ALERT_PROTOCOL_VERSION,
      type: "subscribed",
      device_ids: [...subscriber.deviceIds],
    });
  }

  function onConnection(socket: WebSocket, user: AuthPayload): void {
    const subscriber: Subscriber = {
      socket,
      user,
      // A token bound to a device starts subscribed to that device.
      deviceIds: new Set(user.device_id ? [user.device_id] : []),
      alive: true,
    };
    subscribers.set(socket, subscriber);

    send(socket, {
      version: ALERT_PROTOCOL_VERSION,
      type: "welcome",
      scope: canSubscribeToAll(user) ? "all" : "device",
      device_ids: [...subscriber.deviceIds],
    });

    socket.on("pong", () => {
      subscriber.alive = true;
    });

    socket.on("message", (data: RawData) => {
      const message = parseClientMessage(decode(data));
      if (!message) {
        send(socket, {
          version: ALERT_PROTOCOL_VERSION,
          type: "error",
          message: "Unrecognized message",
        });
        return;
      }

      if (message.type === "ping") {
        send(socket, { version: ALERT_PROTOCOL_VERSION, type: "pong" });
        return;
      }

      handleSubscription(
        subscriber,
        message.device_ids,
        message.type === "subscribe",
      );
    });

    socket.on("close", () => {
      subscribers.delete(socket);
    });

    socket.on("error", () => {
      subscribers.delete(socket);
    });
  }

  function onUpgrade(
    request: IncomingMessage,
    socket: Duplex,
    head: Buffer,
  ): void {
    const url = new URL(request.url ?? "", "http://localhost");
    if (url.pathname !== ALERT_SOCKET_PATH) {
      return;
    }

    const token = extractToken(request);
    const user = token ? authenticateToken(token) : null;

    if (!user) {
      socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit("connection", ws, request);
      onConnection(ws, user);
    });
  }

  server.on("upgrade", onUpgrade);

  return {
    clientCount: () => subscribers.size,
    close: () =>
      new Promise<void>((resolve) => {
        clearInterval(heartbeat);
        unsubscribeFromBus();
        server.off("upgrade", onUpgrade);
        for (const subscriber of subscribers.values()) {
          subscriber.socket.close();
        }
        subscribers.clear();
        wss.close(() => {
          resolve();
        });
      }),
  };
}

export default attachAlertSocket;
