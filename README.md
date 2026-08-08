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
│   ├── swagger.ts                  # Swagger UI setup, served at /api-docs
│   └── *Swagger.js                 # JSDoc OpenAPI annotations per resource
│
├── tests/
│   ├── setup/                      # Vitest global setup + per-worker env
│   ├── helpers/                    # App/DB harness, fakes and HTTP mocks
│   ├── integration/                # supertest tests through createApp()
│   └── unit/                       # Service, repository and middleware tests
│
├── .env.example                    # Required environment variables
├── eslint.config.js                # ESLint (typed) + Prettier compatibility
├── .prettierrc.json
├── tsconfig.json
├── tsconfig.test.json              # Type-checking for tests and vitest.config.ts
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

| Command                 | Description                        |
| ----------------------- | ---------------------------------- |
| `npm run dev`           | Start in watch mode (`tsx`)        |
| `npm run build`         | Compile TypeScript into `dist/`    |
| `npm start`             | Run the compiled server            |
| `npm run typecheck`     | Type-check without emitting output |
| `npm run lint`          | ESLint (type-aware)                |
| `npm run lint:fix`      | ESLint with autofix                |
| `npm run format`        | Format with Prettier               |
| `npm run format:check`  | Verify formatting                  |
| `npm test`              | Run the test suite once (Vitest)   |
| `npm run test:watch`    | Run the test suite in watch mode   |
| `npm run test:coverage` | Run the test suite with coverage   |

---

## 🧪 Testing

Tests run with [Vitest](https://vitest.dev/) and drive the real Express app through [supertest](https://github.com/ladjs/supertest) — `createApp()` is used directly, so no server has to listen.

```bash
npm test               # run everything once
npm run test:watch     # re-run on change
npm run test:coverage  # text + lcov coverage report in coverage/
```

The suite needs a reachable PostgreSQL and nothing more than the variables the app already requires:

| Variable                 | Purpose                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------ |
| `CONNECTION_STRING`      | Required. The suite derives its own database from it by appending `_test`.                 |
| `JWT_SECRET`             | Signing secret. Defaults to `test-jwt-secret` when unset, so tests work out of the box.    |
| `TEST_CONNECTION_STRING` | Optional. Point the suite at an explicit test database instead of the derived `<db>_test`. |

**Your development database is never touched.** With `CONNECTION_STRING=…/seveneleven`, the suite connects to `…/seveneleven_test`, creating that database on first run (the role therefore needs `CREATEDB`, or you can pre-create the database and pass `TEST_CONNECTION_STRING`). The schema is created from the migrations when migration tooling is present, otherwise from `models/setupDB.ts`, and every table is truncated before each test so runs never depend on leftover data.

Layout:

- `tests/integration/` — HTTP-level tests per resource: happy paths, the `404` behaviour of `/:id/latest-data` and `/:id/trend`, the trend cap of 50 readings, the register → login → `/api/users/protected` flow with a real signed token, and the global error handler through `/error`.
- `tests/unit/` — `airQualityService` / `airQualityRepository` (including the `HttpError` 404s), `verifyJWT` (missing, malformed, foreign-secret and expired tokens), `errorHandler` status mapping and `config/env.ts` validation.
- `tests/helpers/` — `useTestApp()` (build app, truncate before each test, close the pool afterwards), seeding helpers, a `Pool` fake and Express request/response doubles.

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
- Vitest + supertest
