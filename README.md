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

| Layer      | Directory       | Responsibility                                                    |
| ---------- | --------------- | ----------------------------------------------------------------- |
| Route      | `api/routes/`   | URL/verb wiring and middleware composition only                   |
| Schema     | `schemas/`      | Zod request schemas (shared source of truth for input validation) |
| Controller | `controllers/`  | HTTP concerns: read request, map result/error to a response       |
| Service    | `services/`     | Business rules, validation of domain invariants                   |
| Repository | `repositories/` | All SQL; returns typed rows                                       |
| Types      | `types/`        | DB row shapes, HTTP helpers, Express request augmentation         |

`api/airQuality` is the fully migrated reference slice (`api/routes/airQualitySensor.ts` → `controllers/airQualityController.ts` → `services/airQualityService.ts` → `repositories/airQualityRepository.ts`). Remaining sensor routes still query `req.pool` directly and are migrated slice by slice.

Middleware order in `app.ts`: `express.json()` → `loggerMiddleware` (Morgan → `access.log`) → pool injector (`req.pool`) → routers → `errorHandler` (→ `error.log`). Per-route, `validate(...)` runs before the handler, so handlers only ever see validated input.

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
│       ├── validate.ts             # Zod request validation middleware
│       └── verifyJWT.ts            # JWT authentication middleware
│
├── schemas/                        # Zod schemas per resource
│   ├── common.ts                   # device id, DECIMAL/INT column helpers
│   ├── company.ts
│   ├── device.ts
│   ├── sensors.ts                  # airquality, temperature, sound, pulse, position
│   └── users.ts
│
├── tests/
│   └── validation.test.ts          # Vitest + supertest validation tests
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
│   ├── swagger.ts                  # Swagger UI setup, served at /api-docs
│   └── *Swagger.js                 # JSDoc OpenAPI annotations per resource
│
├── .env.example                    # Required environment variables
├── eslint.config.js                # ESLint (typed) + Prettier compatibility
├── .prettierrc.json
├── tsconfig.json                   # Type-check config (includes tests)
├── tsconfig.build.json             # Build config (excludes tests)
├── vitest.config.ts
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

Every sensor resource also exposes `/:id/latest-data` (most recent values for a device) and `/:id/trend` (last 50 readings).

---

## ✅ Request Validation

All input is validated with [Zod](https://zod.dev) before it reaches a handler. Schemas live in `schemas/` and are applied in the route files through the `validate` middleware:

```ts
router.post("/", validate({ body: createTemperatureBodySchema }), handler);
router.get("/:id/trend", validate({ params: deviceIdParamSchema }), handler);
```

`validate({ body?, params?, query? })` parses each given part of the request and **replaces** it with the parsed value, so handlers get coerced, defaulted and unknown-key-stripped input. Request types are derived from the schemas with `z.infer`, so the schema is the single source of truth (e.g. `CreateTemperatureBody`).

Schemas mirror the database columns, so values that Postgres would reject or silently truncate are rejected up front with a `400` instead of surfacing as a `500`:

| Field                       | Column         | Rule                                                                      |
| --------------------------- | -------------- | ------------------------------------------------------------------------- |
| `device_id` / device `id`   | `VARCHAR(150)` | non-empty, trimmed, ≤ 150 characters                                      |
| `temperature`               | `DECIMAL(5,2)` | \|value\| < 1000, at most 2 decimal places                                |
| `smoke`, `propane`, `co2`   | `DECIMAL(9,2)` | \|value\| < 10000000, at most 2 decimal places, optional (default `null`) |
| `latitude` / `longitude`    | `DECIMAL(9,6)` | at most 6 decimal places, −90…90 / −180…180                               |
| `sound`, `pulse`            | `INT`          | integer, 0 … 2147483647                                                   |
| `company_name`              | `TEXT`         | non-empty, ≤ 255 characters                                               |
| `email`                     | `VARCHAR(100)` | valid email address, ≤ 100 characters                                     |
| `password`                  | –              | 8 … 72 characters (bcrypt ignores past 72 bytes)                          |
| `role`                      | `TEXT`         | `user` or `admin` (defaults to `user`)                                    |
| `company_id`, `phonenumber` | `INTEGER`      | positive integer within `INT` range, optional                             |

The measurement value of a single-value sensor (`temperature`, `sound`, `pulse`, `latitude`/`longitude`) is required; air quality values remain optional and default to `null`.

### ❌ `400` error shape

Every validation failure returns the same envelope:

```json
{
  "error": "ValidationError",
  "message": "Request validation failed",
  "details": [
    {
      "source": "body",
      "field": "temperature",
      "message": "must have at most 2 decimal places",
      "code": "custom"
    }
  ]
}
```

`source` is `body`, `params` or `query`; `field` is the dotted path within that source; `code` is the Zod issue code. All failures across the validated parts of a request are reported at once.

---

## 🧪 Tests

```bash
npm test        # Vitest (run mode)
```

`tests/validation.test.ts` drives the app through supertest without touching Postgres (validation rejects before any query). Tests are type-checked by `npm run typecheck` and excluded from `npm run build` via `tsconfig.build.json`.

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

| Command                | Description                        |
| ---------------------- | ---------------------------------- |
| `npm run dev`          | Start in watch mode (`tsx`)        |
| `npm run build`        | Compile TypeScript into `dist/`    |
| `npm start`            | Run the compiled server            |
| `npm run typecheck`    | Type-check without emitting output |
| `npm run lint`         | ESLint (type-aware)                |
| `npm run lint:fix`     | ESLint with autofix                |
| `npm run format`       | Format with Prettier               |
| `npm run format:check` | Verify formatting                  |
| `npm test`             | Run the Vitest suite               |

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
