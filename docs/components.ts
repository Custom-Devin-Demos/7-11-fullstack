import type { OpenAPIV3 } from "openapi-types";

/**
 * Reusable OpenAPI components.
 *
 * Schemas are derived from the real SQL in `models/setupDB.ts`, the row types in
 * `types/db.ts` and what the handlers actually serialize. Two `pg` behaviours
 * matter for the wire format:
 *   - `DECIMAL` columns are returned as **strings** (e.g. `"5.20"`).
 *   - `INT` columns are returned as numbers, `TIMESTAMP` as ISO date-time strings.
 */

const nullableString: OpenAPIV3.SchemaObject = {
  type: "string",
  nullable: true,
};

const decimalString: OpenAPIV3.SchemaObject = {
  type: "string",
  nullable: true,
  description: "DECIMAL column; pg serializes it as a string.",
};

const nullableInteger: OpenAPIV3.SchemaObject = {
  type: "integer",
  nullable: true,
};

const timestamp: OpenAPIV3.SchemaObject = {
  type: "string",
  format: "date-time",
};

const nullableTimestamp: OpenAPIV3.SchemaObject = {
  type: "string",
  format: "date-time",
  nullable: true,
};

function reading(
  name: string,
  measurements: Record<string, OpenAPIV3.SchemaObject>,
): OpenAPIV3.SchemaObject {
  return {
    type: "object",
    description: `A single ${name} row as returned by \`SELECT *\`.`,
    required: ["id", "device_id", ...Object.keys(measurements), "created_at"],
    properties: {
      id: { type: "integer" },
      device_id: nullableString,
      ...measurements,
      created_at: timestamp,
    },
  };
}

function trendPoint(
  measurements: Record<string, OpenAPIV3.SchemaObject>,
): OpenAPIV3.SchemaObject {
  return {
    type: "object",
    required: [...Object.keys(measurements), "created_at"],
    properties: { ...measurements, created_at: timestamp },
  };
}

function trendEnvelope(pointRef: string): OpenAPIV3.SchemaObject {
  return {
    type: "object",
    description: "Up to the 50 most recent readings, newest first.",
    required: ["device_id", "trend"],
    properties: {
      device_id: { type: "string" },
      trend: {
        type: "array",
        items: { $ref: `#/components/schemas/${pointRef}` },
      },
    },
  };
}

function latest(
  fields: Record<string, OpenAPIV3.SchemaObject>,
): OpenAPIV3.SchemaObject {
  return {
    type: "object",
    description:
      "Most recent values for a device. Every measurement is prefixed with `latest_`.",
    required: ["device_id", ...Object.keys(fields), "latest_timestamp"],
    properties: {
      device_id: { type: "string" },
      ...fields,
      latest_timestamp: nullableTimestamp,
    },
  };
}

export const schemas: Record<string, OpenAPIV3.SchemaObject> = {
  ErrorResponse: {
    type: "object",
    description:
      "Envelope produced by the global `errorHandler` for unhandled errors.",
    required: ["message", "details"],
    properties: {
      message: { type: "string", example: "an internal server error" },
      details: { type: "string", example: "please try again later" },
    },
  },
  MessageResponse: {
    type: "object",
    description: "Envelope used for 404s and other handled failures.",
    required: ["message"],
    properties: { message: { type: "string" } },
  },
  AuthErrorResponse: {
    type: "object",
    description:
      "Envelope used by the JWT middleware and the register/login handlers.",
    required: ["error"],
    properties: { error: { type: "string" } },
  },

  Company: {
    type: "object",
    required: ["id", "company_name"],
    properties: { id: { type: "integer" }, company_name: nullableString },
  },
  CompanyCreate: {
    type: "object",
    properties: { company_name: { type: "string" } },
  },

  Device: {
    type: "object",
    required: ["id"],
    properties: { id: { type: "string", maxLength: 150 } },
  },
  DeviceCreate: {
    type: "object",
    properties: { id: { type: "string", maxLength: 150 } },
  },

  User: {
    type: "object",
    description:
      "A `users` row. `GET /api/users` uses `SELECT *`, so `password_hash` is included.",
    required: [
      "id",
      "company_id",
      "firstname",
      "surname",
      "password_hash",
      "email",
      "phonenumber",
      "device_id",
      "role",
    ],
    properties: {
      id: { type: "integer" },
      company_id: nullableInteger,
      firstname: nullableString,
      surname: nullableString,
      password_hash: nullableString,
      email: nullableString,
      phonenumber: nullableInteger,
      device_id: nullableString,
      role: nullableString,
    },
  },
  RegisterRequest: {
    type: "object",
    required: ["email", "password"],
    properties: {
      company_id: { type: "integer" },
      firstname: { type: "string" },
      surname: { type: "string" },
      password: { type: "string", format: "password" },
      email: { type: "string", format: "email" },
      phonenumber: { type: "integer" },
      device_id: { type: "string" },
      role: { type: "string", default: "user" },
    },
  },
  LoginRequest: {
    type: "object",
    required: ["email", "password"],
    properties: {
      email: { type: "string", format: "email" },
      password: { type: "string", format: "password" },
    },
  },
  LoginResponse: {
    type: "object",
    required: ["message", "token", "device_id"],
    properties: {
      message: { type: "string", example: "Login successful!" },
      token: {
        type: "string",
        description: "Signed JWT, valid for `JWT_EXPIRES_IN`.",
      },
      device_id: nullableString,
    },
  },
  AuthPayload: {
    type: "object",
    description: "Decoded JWT claims for the authenticated user.",
    required: ["email", "device_id"],
    properties: {
      email: { type: "string" },
      device_id: nullableString,
      role: { type: "string" },
      iat: { type: "integer" },
      exp: { type: "integer" },
    },
  },
  ProtectedResponse: {
    type: "object",
    required: ["user"],
    properties: { user: { $ref: "#/components/schemas/AuthPayload" } },
  },

  AirQualityReading: reading("airquality", {
    smoke: decimalString,
    propane: decimalString,
    co2: decimalString,
  }),
  AirQualityCreate: {
    type: "object",
    required: ["device_id"],
    properties: {
      device_id: { type: "string" },
      smoke: { type: "number", nullable: true },
      propane: { type: "number", nullable: true },
      co2: { type: "number", nullable: true },
    },
  },
  AirQualityLatest: latest({
    latest_smoke: decimalString,
    latest_propane: decimalString,
    latest_co2: decimalString,
  }),
  AirQualityTrendPoint: trendPoint({
    smoke: decimalString,
    propane: decimalString,
    co2: decimalString,
  }),
  AirQualityTrend: trendEnvelope("AirQualityTrendPoint"),

  TemperatureReading: reading("temperature", { temperature: decimalString }),
  TemperatureCreate: {
    type: "object",
    properties: {
      device_id: { type: "string" },
      temperature: { type: "number", nullable: true },
    },
  },
  TemperatureLatest: latest({ latest_temperature: decimalString }),
  TemperatureTrendPoint: trendPoint({ temperature: decimalString }),
  TemperatureTrend: trendEnvelope("TemperatureTrendPoint"),

  SoundLevelReading: reading("soundlevel", { sound: nullableInteger }),
  SoundLevelCreate: {
    type: "object",
    properties: {
      device_id: { type: "string" },
      sound: { type: "integer", nullable: true },
    },
  },
  SoundLevelLatest: latest({ latest_sound: nullableInteger }),
  SoundLevelTrendPoint: trendPoint({ sound: nullableInteger }),
  SoundLevelTrend: trendEnvelope("SoundLevelTrendPoint"),

  PulseReading: reading("pulse", { pulse: nullableInteger }),
  PulseCreate: {
    type: "object",
    properties: {
      device_id: { type: "string" },
      pulse: { type: "integer", nullable: true },
    },
  },
  PulseLatest: latest({ latest_pulse: nullableInteger }),
  PulseTrendPoint: trendPoint({ pulse: nullableInteger }),
  PulseTrend: trendEnvelope("PulseTrendPoint"),

  PositionReading: reading("position", {
    latitude: decimalString,
    longitude: decimalString,
  }),
  PositionCreate: {
    type: "object",
    properties: {
      device_id: { type: "string" },
      latitude: { type: "number", nullable: true },
      longitude: { type: "number", nullable: true },
    },
  },
  PositionLatest: latest({
    latest_longitude: decimalString,
    latest_latitude: decimalString,
  }),
  PositionTrendPoint: trendPoint({
    longitude: decimalString,
    latitude: decimalString,
  }),
  PositionTrend: trendEnvelope("PositionTrendPoint"),

  DeviceLatest: {
    type: "object",
    description:
      "Most recent reading of every sensor for one device. `latest_timestamp` comes from the `position` table.",
    required: [
      "device_id",
      "latest_temperature",
      "latest_pulse",
      "latest_smoke",
      "latest_propane",
      "latest_co2",
      "latest_sound",
      "latest_latitude",
      "latest_longitude",
      "latest_timestamp",
    ],
    properties: {
      device_id: { type: "string" },
      latest_temperature: decimalString,
      latest_pulse: nullableInteger,
      latest_smoke: decimalString,
      latest_propane: decimalString,
      latest_co2: decimalString,
      latest_sound: nullableInteger,
      latest_latitude: decimalString,
      latest_longitude: decimalString,
      latest_timestamp: nullableTimestamp,
    },
  },
  DeviceTrend: {
    type: "object",
    description:
      "Up to the 50 most recent readings per sensor for one device, newest first. Unlike the sensor trend endpoints this never 404s; missing sensors yield empty arrays.",
    required: ["device_id", "trend"],
    properties: {
      device_id: { type: "string" },
      trend: {
        type: "object",
        required: [
          "temperature",
          "airquality",
          "pulse",
          "position",
          "soundlevel",
        ],
        properties: {
          temperature: {
            type: "array",
            items: { $ref: "#/components/schemas/TemperatureTrendPoint" },
          },
          airquality: {
            type: "array",
            items: { $ref: "#/components/schemas/AirQualityTrendPoint" },
          },
          pulse: {
            type: "array",
            items: { $ref: "#/components/schemas/PulseTrendPoint" },
          },
          position: {
            type: "array",
            items: { $ref: "#/components/schemas/PositionTrendPoint" },
          },
          soundlevel: {
            type: "array",
            items: { $ref: "#/components/schemas/SoundLevelTrendPoint" },
          },
        },
      },
    },
  },
};

export const deviceIdParameter: OpenAPIV3.ParameterObject = {
  name: "id",
  in: "path",
  required: true,
  description: "Device id (`device.id`).",
  schema: { type: "string" },
};

export const securitySchemes: Record<string, OpenAPIV3.SecuritySchemeObject> = {
  bearerAuth: {
    type: "http",
    scheme: "bearer",
    bearerFormat: "JWT",
    description:
      "JWT issued by `POST /api/users/login`. Send it as `Authorization: Bearer <token>`.",
  },
};

export function jsonContent(
  schemaRef: string,
): Record<string, OpenAPIV3.MediaTypeObject> {
  return {
    "application/json": {
      schema: { $ref: `#/components/schemas/${schemaRef}` },
    },
  };
}

export function jsonArrayContent(
  schemaRef: string,
): Record<string, OpenAPIV3.MediaTypeObject> {
  return {
    "application/json": {
      schema: {
        type: "array",
        items: { $ref: `#/components/schemas/${schemaRef}` },
      },
    },
  };
}

export const internalErrorResponse: OpenAPIV3.ResponseObject = {
  description: "Unexpected error; produced by the global error handler.",
  content: jsonContent("ErrorResponse"),
};

export function notFoundResponse(
  description: string,
): OpenAPIV3.ResponseObject {
  return { description, content: jsonContent("MessageResponse") };
}
