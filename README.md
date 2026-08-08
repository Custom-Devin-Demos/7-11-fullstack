# 🌍 7-11 Fullstack Sensor API

Backend REST API for IoT sensor data collection, built with **TypeScript**, **Node.js**, **Express 5**, **PostgreSQL** and **Swagger**. It collects and serves readings from environmental and biometric sensors: air quality, GPS position, pulse, sound level and temperature.

---

## 😎 Developers

- Sebastian Ritschewald
- Andreas Zetterlund
- Frank Norqvist

---

## 🏗️ Architecture

Requests flow through clearly separated layers, so features can be added without touching unrelated code:

```
route  →  controller  →  service  →  repository  →  PostgreSQL
```

| Layer      | Directory       | Responsibility                                              |
| ---------- | --------------- | ----------------------------------------------------------- |
| Route      | `api/routes/`   | URL/verb wiring and middleware composition only             |
| Controller | `controllers/`  | HTTP concerns: read request, map result/error to a response |
| Service    | `services/`     | Business rules, validation of domain invariants             |
| Repository | `repositories/` | All SQL; returns typed rows                                 |
| Types      | `types/`        | DB row shapes, HTTP helpers, Express request augmentation   |

`api/airQuality` is the fully migrated reference slice (`api/routes/airQualitySensor.ts` → `controllers/airQualityController.ts` → `services/airQualityService.ts` → `repositories/airQualityRepository.ts`). Remaining sensor routes still query `req.pool` directly and are migrated slice by slice.

Middleware order in `app.ts`: `express.json()` → `loggerMiddleware` (Morgan → `access.log`) → pool injector (`req.pool`) → routers → `errorHandler` (→ `error.log`).

---

## 📁 Project Structure

```
7-11-fullstack/
├── api/
│   └── routes/                     # HTTP routing only
│       ├── airQualitySensor.ts
│       ├── company.ts
│       ├── device.ts
│       ├── gpsSensor.ts
│       ├── pulseSensor.ts
│       ├── soundSensor.ts
│       ├── tempSensor.ts
│       ├── testErrorRoute.ts       # Route that throws, to exercise errorHandler
│       └── users.ts
│
├── controllers/
│   ├── airQualityController.ts     # Reference controller
│   └── middleware/
│       ├── errorHandler.ts         # Global error handler → error.log
│       ├── logger.ts               # Morgan request logger → access.log
│       └── verifyJWT.ts            # JWT authentication middleware
│
├── services/
│   └── airQualityService.ts        # Business logic for the reference slice
│
├── repositories/
│   └── airQualityRepository.ts     # SQL for the reference slice
│
├── models/
│   ├── db.ts                       # Lazily created shared pg Pool
│   └── setupDB.ts                  # Idempotent schema bootstrap
│
├── config/
│   └── env.ts                      # dotenv load + required env validation
│
├── types/
│   ├── db.ts                       # Row types for all 8 tables
│   ├── express.d.ts                # req.pool / req.user augmentation
│   └── http.ts                     # HttpError and shared request/response types
│
├── docs/
│   ├── openapi.ts                  # Spec-first OpenAPI 3 document (typed)
│   ├── components.ts               # Reusable schemas, parameters, responses
│   └── swagger.ts                  # Swagger UI at /api-docs, raw spec at /api-docs.json
│
├── client/
│   ├── schema.ts                   # Generated from openapi.json (do not edit)
│   └── index.ts                    # Typed client: SensorApiClient / createClient
│
├── scripts/
│   └── generateOpenapi.ts          # Validates the spec and writes openapi.json
│
├── openapi.json                    # Generated spec, committed for consumers
│
├── .env.example                    # Required environment variables
├── eslint.config.js                # ESLint (typed) + Prettier compatibility
├── .prettierrc.json
├── tsconfig.json
├── app.ts                          # Express app factory
└── server.ts                       # Entry point: config → app → schema → listen
```

---

## 🚀 Getting Started

### ✅ Prerequisites

- [Node.js](https://nodejs.org/) v20+
- npm
- A reachable PostgreSQL database

### 💾 Installation

```bash
git clone https://github.com/7-eleven-development/7-11-fullstack.git
cd 7-11-fullstack
npm install
cp .env.example .env   # then fill in CONNECTION_STRING and JWT_SECRET
```

Both `CONNECTION_STRING` and `JWT_SECRET` are **required** — the server fails fast at startup if either is missing.

---

## ▶️ Running the Server

```bash
npm run dev     # watch mode via tsx
npm run build   # compile TypeScript to dist/
npm start       # run the compiled server
```

Visit: [http://localhost:8000](http://localhost:8000)
Swagger Docs: [http://localhost:8000/api-docs](http://localhost:8000/api-docs)

---

## 📡 Available Endpoints

| Resource    | Endpoint                      | Methods       |
| ----------- | ----------------------------- | ------------- |
| Company     | `/api/company`                | `GET`, `POST` |
| Users       | `/api/users`                  | `GET`         |
| Users       | `/api/users/register`         | `POST`        |
| Users       | `/api/users/login`            | `POST`        |
| Users       | `/api/users/protected`        | `GET` (JWT)   |
| Device      | `/api/device`                 | `GET`, `POST` |
| Device      | `/api/device/:id/latest-data` | `GET`         |
| Device      | `/api/device/:id/trend`       | `GET`         |
| Air Quality | `/api/airQuality`             | `GET`, `POST` |
| GPS         | `/api/gps`                    | `GET`, `POST` |
| Pulse       | `/api/pulse`                  | `GET`, `POST` |
| Sound       | `/api/sound`                  | `GET`, `POST` |
| Temperature | `/api/temp`                   | `GET`, `POST` |

Every sensor resource also exposes `/:id/latest-data` (most recent values for a device) and `/:id/trend` (last 50 readings). `GET /error` deliberately throws, to exercise the global error handler.

---

## 📄 OpenAPI Spec

The spec is **spec-first** and hand-written in `docs/openapi.ts`, typed as `OpenAPIV3.Document`, so `npm run typecheck` catches structural mistakes. It covers every mounted route, the bearer-JWT security scheme and the real error envelopes (`{ message, details }` from the error handler, `{ message }` for 404s, `{ error }` for auth failures).

```bash
npm run openapi:generate   # validate the spec and write openapi.json
npm run openapi:check      # fail if the committed openapi.json has drifted (for CI)
```

- Swagger UI: [http://localhost:8000/api-docs](http://localhost:8000/api-docs)
- Raw spec: [http://localhost:8000/api-docs.json](http://localhost:8000/api-docs.json)

`openapi.json` is generated and committed; edit `docs/openapi.ts` (and `docs/components.ts`) and regenerate rather than editing it by hand. It is Prettier-ignored, so `npm run openapi:check` can compare bytes exactly.

> Note: `pg` returns `DECIMAL` columns as **strings**, so measurements such as `smoke` or `temperature` are strings in responses even though request bodies take numbers. The spec reflects this.

---

## 🧑‍💻 Typed Client

`client/schema.ts` is generated from `openapi.json` with `openapi-typescript`; `client/index.ts` is a hand-written thin `fetch` wrapper and the only entry point consumers should import.

```bash
npm run client:generate    # regenerate client/schema.ts from openapi.json
npm run codegen            # openapi:generate + client:generate
```

```ts
import { createClient, ApiError } from "./client/index.js";

const api = createClient({ baseUrl: "http://localhost:8000" });

await api.createDevice({ id: "device-1" });
await api.airQuality.create({ device_id: "device-1", smoke: 5.2 });

const latest = await api.airQuality.latest("device-1"); // AirQualityLatest
const trend = await api.temperature.trend("device-1"); // TemperatureTrend

await api.login({ email: "user@example.com", password: "secret" }); // stores the JWT
const { user } = await api.getProtected();

try {
  await api.pulse.latest("unknown");
} catch (err) {
  if (err instanceof ApiError) console.error(err.status, err.body);
}
```

| Surface                                                         | Description                                                        |
| --------------------------------------------------------------- | ------------------------------------------------------------------ |
| `api.airQuality` / `gps` / `pulse` / `sound` / `temperature`    | `list()`, `latest(deviceId)`, `trend(deviceId)`, `create(reading)` |
| `api.listDevices()` / `createDevice()`                          | Device registry                                                    |
| `api.getDeviceLatest()` / `getDeviceTrend()`                    | Cross-sensor views for one device                                  |
| `api.listCompanies()` / `createCompany()`                       | Companies                                                          |
| `api.listUsers()` / `register()` / `login()` / `getProtected()` | Users; `login()` stores the JWT, `setToken()` sets it manually     |

All request/response types are re-exported from `client/index.ts` (e.g. `AirQualityReading`, `DeviceTrend`, `LoginResponse`). Non-2xx responses reject with `ApiError` carrying `status` and the parsed error body.

---

## 📘 Example: Air Quality API

### ➕ POST `/api/airQuality`

```json
{
  "device_id": "device-1",
  "smoke": 5.2,
  "propane": 3.1,
  "co2": 2.7
}
```

**Response** (`201`):

```json
{
  "id": 1,
  "device_id": "device-1",
  "smoke": "5.20",
  "propane": "3.10",
  "co2": "2.70",
  "created_at": "2025-04-25T12:34:56.789Z"
}
```

---

## 🧰 Scripts

| Command                | Description                            |
| ---------------------- | -------------------------------------- |
| `npm run dev`          | Start in watch mode (`tsx`)            |
| `npm run build`        | Compile TypeScript into `dist/`        |
| `npm start`            | Run the compiled server                |
| `npm run typecheck`    | Type-check without emitting output     |
| `npm run lint`         | ESLint (type-aware)                    |
| `npm run lint:fix`     | ESLint with autofix                    |
| `npm run format`       | Format with Prettier                   |
| `npm run format:check` | Verify formatting                      |
| `npm test`             | Placeholder until the test suite lands |

| Codegen command            | Description                                       |
| -------------------------- | ------------------------------------------------- |
| `npm run openapi:generate` | Validate `docs/openapi.ts` → write `openapi.json` |
| `npm run openapi:check`    | Verify `openapi.json` is valid and not drifted    |
| `npm run client:generate`  | Regenerate `client/schema.ts` from `openapi.json` |
| `npm run codegen`          | Both of the above, in order                       |

---

## 🗄️ Database

`models/setupDB.ts` creates the schema on startup (`company`, `device`, `users`, `airquality`, `temperature`, `soundlevel`, `position`, `pulse`) using `CREATE TABLE IF NOT EXISTS`. This will be replaced by real migrations.

---

## 🛠️ Tech Stack

- TypeScript
- Node.js + Express 5 (ESM)
- PostgreSQL via `pg`
- JWT (`jsonwebtoken`) + bcrypt
- Swagger / OpenAPI
- ESLint + Prettier
