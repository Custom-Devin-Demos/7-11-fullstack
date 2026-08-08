import { API_BASE_URL } from "../config";
import type {
  Device,
  DeviceLatestData,
  DeviceTrend,
  LoginResponse,
} from "./types";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }

  get isAuthFailure(): boolean {
    return this.status === 401 || this.status === 403;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }
}

/**
 * ADAPTER SEAM: the surface the UI depends on. Workstream 6's generated client
 * can be dropped in behind this interface without touching any screen.
 */
export interface SensorApi {
  login(email: string, password: string): Promise<LoginResponse>;
  listDevices(token: string): Promise<Device[]>;
  getLatestData(
    token: string,
    deviceId: string,
  ): Promise<DeviceLatestData | null>;
  getTrend(token: string, deviceId: string): Promise<DeviceTrend | null>;
}

interface ErrorBody {
  message?: unknown;
  error?: unknown;
}

function messageFromBody(body: unknown, fallback: string): string {
  if (typeof body === "object" && body !== null) {
    const { message, error } = body as ErrorBody;
    if (typeof message === "string") return message;
    if (typeof error === "string") return error;
  }
  return fallback;
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, init);
  } catch {
    throw new ApiError(0, `Cannot reach the API at ${API_BASE_URL}`);
  }

  const text = await response.text();
  let body: unknown = null;
  if (text.length > 0) {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      messageFromBody(body, `Request failed with status ${response.status}`),
    );
  }

  return body as T;
}

function authHeaders(token: string): HeadersInit {
  return { Authorization: `Bearer ${token}` };
}

export const restSensorApi: SensorApi = {
  login(email, password) {
    return request<LoginResponse>("/api/users/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
  },

  listDevices(token) {
    return request<Device[]>("/api/device", { headers: authHeaders(token) });
  },

  async getLatestData(token, deviceId) {
    try {
      return await request<DeviceLatestData>(
        `/api/device/${encodeURIComponent(deviceId)}/latest-data`,
        { headers: authHeaders(token) },
      );
    } catch (err) {
      if (err instanceof ApiError && err.isNotFound) return null;
      throw err;
    }
  },

  async getTrend(token, deviceId) {
    try {
      return await request<DeviceTrend>(
        `/api/device/${encodeURIComponent(deviceId)}/trend`,
        { headers: authHeaders(token) },
      );
    } catch (err) {
      if (err instanceof ApiError && err.isNotFound) return null;
      throw err;
    }
  },
};

/**
 * The single place to swap in workstream 6's generated client once it lands on
 * `main`; every screen imports `api` and nothing else.
 */
export const api: SensorApi = restSensorApi;
