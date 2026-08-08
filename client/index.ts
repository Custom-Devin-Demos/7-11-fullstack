import type { components } from "./schema.js";

/**
 * Typed client for the 7-11 Sensor API.
 *
 * `schema.ts` is generated from `openapi.json` by `npm run client:generate`;
 * this file is the hand-written public surface and is the only entry point
 * consumers should import.
 */

export type { components, operations, paths } from "./schema.js";

type Schemas = components["schemas"];

export type AirQualityReading = Schemas["AirQualityReading"];
export type AirQualityCreate = Schemas["AirQualityCreate"];
export type AirQualityLatest = Schemas["AirQualityLatest"];
export type AirQualityTrend = Schemas["AirQualityTrend"];

export type PositionReading = Schemas["PositionReading"];
export type PositionCreate = Schemas["PositionCreate"];
export type PositionLatest = Schemas["PositionLatest"];
export type PositionTrend = Schemas["PositionTrend"];

export type PulseReading = Schemas["PulseReading"];
export type PulseCreate = Schemas["PulseCreate"];
export type PulseLatest = Schemas["PulseLatest"];
export type PulseTrend = Schemas["PulseTrend"];

export type SoundLevelReading = Schemas["SoundLevelReading"];
export type SoundLevelCreate = Schemas["SoundLevelCreate"];
export type SoundLevelLatest = Schemas["SoundLevelLatest"];
export type SoundLevelTrend = Schemas["SoundLevelTrend"];

export type TemperatureReading = Schemas["TemperatureReading"];
export type TemperatureCreate = Schemas["TemperatureCreate"];
export type TemperatureLatest = Schemas["TemperatureLatest"];
export type TemperatureTrend = Schemas["TemperatureTrend"];

export type Device = Schemas["Device"];
export type DeviceCreate = Schemas["DeviceCreate"];
export type DeviceLatest = Schemas["DeviceLatest"];
export type DeviceTrend = Schemas["DeviceTrend"];

export type Company = Schemas["Company"];
export type CompanyCreate = Schemas["CompanyCreate"];

export type User = Schemas["User"];
export type RegisterRequest = Schemas["RegisterRequest"];
export type LoginRequest = Schemas["LoginRequest"];
export type LoginResponse = Schemas["LoginResponse"];
export type ProtectedResponse = Schemas["ProtectedResponse"];
export type AuthPayload = Schemas["AuthPayload"];

export type ErrorResponse = Schemas["ErrorResponse"];
export type MessageResponse = Schemas["MessageResponse"];
export type AuthErrorResponse = Schemas["AuthErrorResponse"];

/** Thrown for any non-2xx response; `body` is the parsed error envelope. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`Request failed with status ${String(status)}`);
    this.name = "ApiError";
  }
}

export interface ApiClientOptions {
  /** Server origin without a trailing slash, e.g. `http://localhost:8000`. */
  baseUrl: string;
  /** Bearer token used for JWT-protected operations. */
  token?: string;
  /** Custom `fetch`, e.g. for React Native or tests. Defaults to `globalThis.fetch`. */
  fetch?: typeof globalThis.fetch;
}

type Request = <TResponse>(
  method: "GET" | "POST",
  path: string,
  body?: unknown,
) => Promise<TResponse>;

/**
 * Shared shape of the five sensor resources: each exposes `GET /`,
 * `GET /:id/latest-data`, `GET /:id/trend` and `POST /`.
 */
export class SensorResource<TReading, TCreate, TLatest, TTrend> {
  constructor(
    private readonly request: Request,
    private readonly basePath: string,
  ) {}

  list(): Promise<TReading[]> {
    return this.request<TReading[]>("GET", this.basePath);
  }

  /** Most recent values for a device; rejects with `ApiError` (404) when there are none. */
  latest(deviceId: string): Promise<TLatest> {
    return this.request<TLatest>(
      "GET",
      `${this.basePath}/${encodeURIComponent(deviceId)}/latest-data`,
    );
  }

  /** Last 50 readings for a device, newest first. */
  trend(deviceId: string): Promise<TTrend> {
    return this.request<TTrend>(
      "GET",
      `${this.basePath}/${encodeURIComponent(deviceId)}/trend`,
    );
  }

  create(reading: TCreate): Promise<TReading> {
    return this.request<TReading>("POST", this.basePath, reading);
  }
}

export class SensorApiClient {
  readonly airQuality: SensorResource<
    AirQualityReading,
    AirQualityCreate,
    AirQualityLatest,
    AirQualityTrend
  >;
  readonly gps: SensorResource<
    PositionReading,
    PositionCreate,
    PositionLatest,
    PositionTrend
  >;
  readonly pulse: SensorResource<
    PulseReading,
    PulseCreate,
    PulseLatest,
    PulseTrend
  >;
  readonly sound: SensorResource<
    SoundLevelReading,
    SoundLevelCreate,
    SoundLevelLatest,
    SoundLevelTrend
  >;
  readonly temperature: SensorResource<
    TemperatureReading,
    TemperatureCreate,
    TemperatureLatest,
    TemperatureTrend
  >;

  private readonly baseUrl: string;
  private readonly fetchImpl: typeof globalThis.fetch;
  private token: string | undefined;

  constructor(options: ApiClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.fetchImpl = options.fetch ?? globalThis.fetch.bind(globalThis);
    this.token = options.token;

    const request: Request = this.request.bind(this);
    this.airQuality = new SensorResource(request, "/api/airQuality");
    this.gps = new SensorResource(request, "/api/gps");
    this.pulse = new SensorResource(request, "/api/pulse");
    this.sound = new SensorResource(request, "/api/sound");
    this.temperature = new SensorResource(request, "/api/temp");
  }

  /** Set or clear the bearer token used for protected operations. */
  setToken(token: string | undefined): void {
    this.token = token;
  }

  listDevices(): Promise<Device[]> {
    return this.request<Device[]>("GET", "/api/device");
  }

  createDevice(device: DeviceCreate): Promise<Device> {
    return this.request<Device>("POST", "/api/device", device);
  }

  /** Latest reading of every sensor for one device. */
  getDeviceLatest(deviceId: string): Promise<DeviceLatest> {
    return this.request<DeviceLatest>(
      "GET",
      `/api/device/${encodeURIComponent(deviceId)}/latest-data`,
    );
  }

  /** Last 50 readings per sensor for one device; missing sensors yield empty arrays. */
  getDeviceTrend(deviceId: string): Promise<DeviceTrend> {
    return this.request<DeviceTrend>(
      "GET",
      `/api/device/${encodeURIComponent(deviceId)}/trend`,
    );
  }

  listCompanies(): Promise<Company[]> {
    return this.request<Company[]>("GET", "/api/company");
  }

  createCompany(company: CompanyCreate): Promise<Company> {
    return this.request<Company>("POST", "/api/company", company);
  }

  listUsers(): Promise<User[]> {
    return this.request<User[]>("GET", "/api/users");
  }

  register(user: RegisterRequest): Promise<MessageResponse> {
    return this.request<MessageResponse>("POST", "/api/users/register", user);
  }

  /** Logs in and stores the returned token on this client. */
  async login(credentials: LoginRequest): Promise<LoginResponse> {
    const result = await this.request<LoginResponse>(
      "POST",
      "/api/users/login",
      credentials,
    );
    this.token = result.token;
    return result;
  }

  /** Echoes the caller's JWT claims; requires a token. */
  getProtected(): Promise<ProtectedResponse> {
    return this.request<ProtectedResponse>("GET", "/api/users/protected");
  }

  private async request<TResponse>(
    method: "GET" | "POST",
    path: string,
    body?: unknown,
  ): Promise<TResponse> {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    if (this.token !== undefined) {
      headers.Authorization = `Bearer ${this.token}`;
    }

    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    const text = await response.text();
    const parsed: unknown = text === "" ? undefined : JSON.parse(text);

    if (!response.ok) {
      throw new ApiError(response.status, parsed);
    }

    return parsed as TResponse;
  }
}

export function createClient(options: ApiClientOptions): SensorApiClient {
  return new SensorApiClient(options);
}

export default SensorApiClient;
