import type { OpenAPIV3 } from "openapi-types";
import {
  deviceIdParameter,
  internalErrorResponse,
  jsonArrayContent,
  jsonContent,
  notFoundResponse,
  schemas,
  securitySchemes,
} from "./components.js";

/**
 * Hand-written, spec-first OpenAPI 3 document for the sensor API.
 *
 * It is typed as `OpenAPIV3.Document`, so `npm run typecheck` catches structural
 * mistakes, and `npm run openapi:generate` validates it and writes `openapi.json`
 * (from which the typed client in `client/` is generated).
 */

interface SensorResource {
  /** Path prefix as mounted in `app.ts`, e.g. `/api/temp`. */
  basePath: string;
  /** OpenAPI tag name. */
  tag: string;
  /** Human-readable resource name used in summaries. */
  label: string;
  /** Schema names in `components.schemas`. */
  readingSchema: string;
  createSchema: string;
  latestSchema: string;
  trendSchema: string;
  /** `true` when the handler rejects a missing `device_id` with 400. */
  requiresDeviceId?: boolean;
}

function sensorPaths(resource: SensorResource): OpenAPIV3.PathsObject {
  const {
    basePath,
    tag,
    label,
    readingSchema,
    createSchema,
    latestSchema,
    trendSchema,
    requiresDeviceId = false,
  } = resource;

  const createResponses: OpenAPIV3.ResponsesObject = {
    "201": {
      description: `The stored ${label} reading.`,
      content: jsonContent(readingSchema),
    },
    ...(requiresDeviceId
      ? {
          "400": {
            description: "`device_id` is missing from the request body.",
            content: jsonContent("MessageResponse"),
          },
        }
      : {}),
    "500": internalErrorResponse,
  };

  return {
    [basePath]: {
      get: {
        tags: [tag],
        operationId: `list${tag}`,
        summary: `List every ${label} reading`,
        responses: {
          "200": {
            description: `All ${label} readings.`,
            content: jsonArrayContent(readingSchema),
          },
          "500": internalErrorResponse,
        },
      },
      post: {
        tags: [tag],
        operationId: `create${tag}`,
        summary: `Store a new ${label} reading`,
        requestBody: {
          required: true,
          content: jsonContent(createSchema),
        },
        responses: createResponses,
      },
    },
    [`${basePath}/{id}/latest-data`]: {
      get: {
        tags: [tag],
        operationId: `getLatest${tag}`,
        summary: `Most recent ${label} values for one device`,
        parameters: [deviceIdParameter],
        responses: {
          "200": {
            description: `Latest ${label} values.`,
            content: jsonContent(latestSchema),
          },
          "404": notFoundResponse(`The device has no ${label} readings.`),
          "500": internalErrorResponse,
        },
      },
    },
    [`${basePath}/{id}/trend`]: {
      get: {
        tags: [tag],
        operationId: `get${tag}Trend`,
        summary: `Last 50 ${label} readings for one device`,
        parameters: [deviceIdParameter],
        responses: {
          "200": {
            description: `${label} trend, newest first.`,
            content: jsonContent(trendSchema),
          },
          "404": notFoundResponse(`The device has no ${label} readings.`),
          "500": internalErrorResponse,
        },
      },
    },
  };
}

const sensorResources: SensorResource[] = [
  {
    basePath: "/api/airQuality",
    tag: "AirQuality",
    label: "air quality",
    readingSchema: "AirQualityReading",
    createSchema: "AirQualityCreate",
    latestSchema: "AirQualityLatest",
    trendSchema: "AirQualityTrend",
    requiresDeviceId: true,
  },
  {
    basePath: "/api/gps",
    tag: "Gps",
    label: "GPS position",
    readingSchema: "PositionReading",
    createSchema: "PositionCreate",
    latestSchema: "PositionLatest",
    trendSchema: "PositionTrend",
  },
  {
    basePath: "/api/pulse",
    tag: "Pulse",
    label: "pulse",
    readingSchema: "PulseReading",
    createSchema: "PulseCreate",
    latestSchema: "PulseLatest",
    trendSchema: "PulseTrend",
  },
  {
    basePath: "/api/sound",
    tag: "Sound",
    label: "sound level",
    readingSchema: "SoundLevelReading",
    createSchema: "SoundLevelCreate",
    latestSchema: "SoundLevelLatest",
    trendSchema: "SoundLevelTrend",
  },
  {
    basePath: "/api/temp",
    tag: "Temperature",
    label: "temperature",
    readingSchema: "TemperatureReading",
    createSchema: "TemperatureCreate",
    latestSchema: "TemperatureLatest",
    trendSchema: "TemperatureTrend",
  },
];

const sensorPathItems: OpenAPIV3.PathsObject =
  sensorResources.reduce<OpenAPIV3.PathsObject>(
    (paths, resource) => ({ ...paths, ...sensorPaths(resource) }),
    {},
  );

const otherPaths: OpenAPIV3.PathsObject = {
  "/": {
    get: {
      tags: ["Meta"],
      operationId: "getRoot",
      summary: "Liveness check",
      responses: {
        "200": {
          description: "Static greeting.",
          content: {
            "text/html": {
              schema: { type: "string", example: "Hello, World!" },
            },
          },
        },
      },
    },
  },
  "/error": {
    get: {
      tags: ["Meta"],
      operationId: "triggerError",
      summary: "Throw on purpose to exercise the global error handler",
      responses: { "500": internalErrorResponse },
    },
  },
  "/api/device": {
    get: {
      tags: ["Device"],
      operationId: "listDevices",
      summary: "List every registered device",
      responses: {
        "200": {
          description: "All devices.",
          content: jsonArrayContent("Device"),
        },
        "500": internalErrorResponse,
      },
    },
    post: {
      tags: ["Device"],
      operationId: "createDevice",
      summary: "Register a device",
      requestBody: { required: true, content: jsonContent("DeviceCreate") },
      responses: {
        "201": {
          description: "The stored device.",
          content: jsonContent("Device"),
        },
        "500": internalErrorResponse,
      },
    },
  },
  "/api/device/{id}/latest-data": {
    get: {
      tags: ["Device"],
      operationId: "getLatestDeviceData",
      summary: "Most recent reading of every sensor for one device",
      description:
        "Never 404s: an unknown device id yields 200 with every `latest_*` field `null`.",
      parameters: [deviceIdParameter],
      responses: {
        "200": {
          description:
            "Latest values across all sensors. Sensors without readings are `null`.",
          content: jsonContent("DeviceLatest"),
        },
        "500": internalErrorResponse,
      },
    },
  },
  "/api/device/{id}/trend": {
    get: {
      tags: ["Device"],
      operationId: "getDeviceTrend",
      summary: "Last 50 readings per sensor for one device",
      parameters: [deviceIdParameter],
      responses: {
        "200": {
          description: "Per-sensor trends, newest first.",
          content: jsonContent("DeviceTrend"),
        },
        "500": internalErrorResponse,
      },
    },
  },
  "/api/company": {
    get: {
      tags: ["Company"],
      operationId: "listCompanies",
      summary: "List every company",
      responses: {
        "200": {
          description: "All companies.",
          content: jsonArrayContent("Company"),
        },
        "500": internalErrorResponse,
      },
    },
    post: {
      tags: ["Company"],
      operationId: "createCompany",
      summary: "Create a company",
      requestBody: { required: true, content: jsonContent("CompanyCreate") },
      responses: {
        "201": {
          description: "The stored company.",
          content: jsonContent("Company"),
        },
        "500": internalErrorResponse,
      },
    },
  },
  "/api/users": {
    get: {
      tags: ["Users"],
      operationId: "listUsers",
      summary: "List every user",
      description:
        "Uses `SELECT *`, so the response includes each user's `password_hash`.",
      responses: {
        "200": { description: "All users.", content: jsonArrayContent("User") },
        "500": internalErrorResponse,
      },
    },
  },
  "/api/users/register": {
    post: {
      tags: ["Users"],
      operationId: "registerUser",
      summary: "Register a user",
      requestBody: { required: true, content: jsonContent("RegisterRequest") },
      responses: {
        "201": {
          description: "The user was created.",
          content: jsonContent("MessageResponse"),
        },
        "400": {
          description: "`email` or `password` is missing.",
          content: jsonContent("AuthErrorResponse"),
        },
        "500": internalErrorResponse,
      },
    },
  },
  "/api/users/login": {
    post: {
      tags: ["Users"],
      operationId: "loginUser",
      summary: "Exchange credentials for a JWT",
      requestBody: { required: true, content: jsonContent("LoginRequest") },
      responses: {
        "200": {
          description: "Signed JWT plus the user's device id.",
          content: jsonContent("LoginResponse"),
        },
        "400": {
          description: "`email` or `password` is missing.",
          content: jsonContent("AuthErrorResponse"),
        },
        "401": {
          description: "Unknown email or wrong password.",
          content: jsonContent("AuthErrorResponse"),
        },
        "500": internalErrorResponse,
      },
    },
  },
  "/api/users/protected": {
    get: {
      tags: ["Users"],
      operationId: "getProtected",
      summary: "Echo the caller's JWT claims",
      security: [{ bearerAuth: [] }],
      responses: {
        "200": {
          description: "The decoded JWT payload.",
          content: jsonContent("ProtectedResponse"),
        },
        "401": {
          description: "The `Authorization` header or bearer token is missing.",
          content: jsonContent("AuthErrorResponse"),
        },
        "403": {
          description: "The token is invalid or expired.",
          content: jsonContent("AuthErrorResponse"),
        },
      },
    },
  },
};

export const openApiDocument: OpenAPIV3.Document = {
  openapi: "3.0.3",
  info: {
    title: "7-11 Sensor API",
    version: "1.0.0",
    description:
      "REST API for IoT sensor data (air quality, GPS, pulse, sound level, temperature) plus device, company and user management.\n\nNote that PostgreSQL `DECIMAL` columns are serialized by `pg` as **strings**, so measurement fields such as `smoke` or `temperature` are strings in responses even though they are numbers in request bodies.",
  },
  servers: [
    { url: "http://localhost:8000", description: "Local development server" },
  ],
  tags: [
    { name: "Meta", description: "Liveness and error-handler probes" },
    { name: "AirQuality", description: "Air quality sensor data" },
    { name: "Gps", description: "GPS position data" },
    { name: "Pulse", description: "Pulse sensor data" },
    { name: "Sound", description: "Sound level sensor data" },
    { name: "Temperature", description: "Temperature sensor data" },
    { name: "Device", description: "Devices and cross-sensor device views" },
    { name: "Company", description: "Companies owning users and devices" },
    {
      name: "Users",
      description: "Registration, login and JWT-protected access",
    },
  ],
  paths: { ...otherPaths, ...sensorPathItems },
  components: { schemas, securitySchemes },
};

export default openApiDocument;
