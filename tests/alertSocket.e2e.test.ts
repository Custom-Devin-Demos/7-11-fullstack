import http from "http";
import type { AddressInfo } from "net";
import jwt from "jsonwebtoken";
import WebSocket from "ws";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ALERT_SOCKET_PATH,
  attachAlertSocket,
  type AlertSocket,
} from "../api/ws/alertSocket.js";
import { createApp } from "../app.js";
import { getConfig } from "../config/env.js";
import { getPool } from "../models/db.js";
import setupTables from "../models/setupDB.js";
import type { ServerMessage } from "../types/alerts.js";

const DEVICE_A = "alert-e2e-a";
const DEVICE_B = "alert-e2e-b";

/**
 * The end-to-end test needs a reachable database; it is skipped (rather than
 * failed) when the environment has none, so `npm test` stays useful without
 * Postgres.
 */
const databaseAvailable = await (async (): Promise<boolean> => {
  try {
    await getPool().query("SELECT 1");
    return true;
  } catch {
    return false;
  }
})();

function decode(raw: WebSocket.RawData): string {
  if (Array.isArray(raw)) {
    return Buffer.concat(raw).toString("utf8");
  }
  return Buffer.from(raw as Buffer).toString("utf8");
}

/** Buffers server messages from the moment the socket is created. */
class TestClient {
  private readonly received: ServerMessage[] = [];

  private constructor(readonly socket: WebSocket) {}

  static async connect(url: string): Promise<TestClient> {
    const socket = new WebSocket(url);
    const client = new TestClient(socket);
    socket.on("message", (raw: WebSocket.RawData) => {
      client.received.push(JSON.parse(decode(raw)) as ServerMessage);
    });
    await new Promise<void>((resolve, reject) => {
      socket.once("open", resolve);
      socket.once("error", reject);
    });
    return client;
  }

  async waitFor(
    predicate: (message: ServerMessage) => boolean,
    timeoutMs = 4000,
  ): Promise<ServerMessage> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const index = this.received.findIndex(predicate);
      if (index !== -1) {
        const [message] = this.received.splice(index, 1);
        if (message) {
          return message;
        }
      }
      if (Date.now() > deadline) {
        throw new Error(
          `Timed out waiting for message; saw ${JSON.stringify(this.received)}`,
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }

  messages(): ServerMessage[] {
    return [...this.received];
  }

  clear(): void {
    this.received.length = 0;
  }

  close(): void {
    this.socket.close();
  }
}

describe.skipIf(!databaseAvailable)("live alert channel", () => {
  let server: http.Server;
  let alertSocket: AlertSocket;
  let baseUrl: string;
  let wsUrl: string;
  let token: string;

  beforeAll(async () => {
    await setupTables();
    await getPool().query(
      `INSERT INTO device (id) VALUES ($1), ($2) ON CONFLICT DO NOTHING`,
      [DEVICE_A, DEVICE_B],
    );

    server = http.createServer(createApp());
    alertSocket = attachAlertSocket(server);
    await new Promise<void>((resolve) => server.listen(0, resolve));

    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
    wsUrl = `ws://127.0.0.1:${port}${ALERT_SOCKET_PATH}`;
    token = jwt.sign(
      { email: "alerts@example.com", device_id: null, role: "admin" },
      getConfig().jwtSecret,
      { expiresIn: "5m" },
    );
  });

  afterAll(async () => {
    await alertSocket.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await getPool().query(`DELETE FROM alert WHERE device_id = ANY($1)`, [
      [DEVICE_A, DEVICE_B],
    ]);
    await getPool().query(`DELETE FROM temperature WHERE device_id = ANY($1)`, [
      [DEVICE_A, DEVICE_B],
    ]);
    await getPool().query(`DELETE FROM device WHERE id = ANY($1)`, [
      [DEVICE_A, DEVICE_B],
    ]);
    await getPool().end();
  });

  async function connect(deviceIds: string[]): Promise<TestClient> {
    const client = await TestClient.connect(`${wsUrl}?token=${token}`);
    await client.waitFor((message) => message.type === "welcome");
    client.socket.send(
      JSON.stringify({ type: "subscribe", device_ids: deviceIds }),
    );
    await client.waitFor((message) => message.type === "subscribed");
    return client;
  }

  async function postTemperature(
    deviceId: string,
    temperature: number,
  ): Promise<number> {
    const response = await fetch(`${baseUrl}/api/temp`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ device_id: deviceId, temperature }),
    });
    return response.status;
  }

  it("rejects unauthenticated connections", async () => {
    await expect(TestClient.connect(wsUrl)).rejects.toThrow(/401/);
  });

  it("pushes an alert when an ingested reading breaches a threshold", async () => {
    const client = await connect([DEVICE_A]);

    expect(await postTemperature(DEVICE_A, 99)).toBe(201);
    const message = await client.waitFor((m) => m.type === "alert");
    if (message.type !== "alert") {
      throw new Error("expected an alert message");
    }

    expect(message.alert).toMatchObject({
      device_id: DEVICE_A,
      sensor: "temperature",
      metric: "temperature",
      severity: "critical",
      value: 99,
      threshold: 45,
      comparison: "above",
    });
    expect(message.version).toBe(message.alert.version);

    client.close();
  });

  it("only delivers alerts for subscribed devices", async () => {
    const client = await connect([DEVICE_A]);
    client.clear();

    expect(await postTemperature(DEVICE_B, 99)).toBe(201);
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(client.messages()).toEqual([]);

    client.close();
  });

  it("fans out to several concurrent subscribers", async () => {
    const first = await connect([DEVICE_A]);
    const second = await connect([DEVICE_A, DEVICE_B]);

    expect(await postTemperature(DEVICE_A, 99)).toBe(201);
    await first.waitFor((m) => m.type === "alert");
    await second.waitFor((m) => m.type === "alert");

    first.close();
    second.close();
  });

  it("persists the alert so it is readable over REST", async () => {
    const response = await fetch(
      `${baseUrl}/api/alerts?device_id=${DEVICE_A}&limit=5`,
      { headers: { authorization: `Bearer ${token}` } },
    );
    expect(response.status).toBe(200);

    const body = (await response.json()) as {
      alerts: { device_id: string; severity: string }[];
    };
    expect(body.alerts.length).toBeGreaterThan(0);
    expect(body.alerts[0]).toMatchObject({
      device_id: DEVICE_A,
      severity: "critical",
    });
  });

  it("requires a token on the REST history endpoint", async () => {
    const response = await fetch(`${baseUrl}/api/alerts`);
    expect(response.status).toBe(401);
  });

  it("does not leak subscribers after disconnect", async () => {
    const client = await connect([DEVICE_A]);
    const before = alertSocket.clientCount();
    client.close();
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(alertSocket.clientCount()).toBe(before - 1);
  });
});
