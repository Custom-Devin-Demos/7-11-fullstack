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
| Migration  | `migrations/`   | Schema definition and evolution (`node-pg-migrate`)         |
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
├── repositories/                   # Typed repository per table (all SQL lives here)
│   ├── airQualityRepository.ts     # SQL for the reference slice
│   ├── companyRepository.ts
│   ├── deviceRepository.ts
│   ├── positionRepository.ts
│   ├── pulseRepository.ts
│   ├── soundLevelRepository.ts
│   ├── temperatureRepository.ts
│   └── userRepository.ts
│
├── migrations/                     # node-pg-migrate migrations (own the schema)
│
├── models/
│   ├── db.ts                       # Lazily created shared pg Pool
│   └── schema.ts                   # Startup check that migrations have been run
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

### 🧱 Run the migrations first

The application never creates or alters tables. **Migrations must run before the server starts**, otherwise startup fails with a message listing the missing tables.

```bash
npm run migrate:up
```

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

| Command                         | Description                            |
| ------------------------------- | -------------------------------------- |
| `npm run dev`                   | Start in watch mode (`tsx`)            |
| `npm run build`                 | Compile TypeScript into `dist/`        |
| `npm start`                     | Run the compiled server                |
| `npm run migrate:up`            | Apply all pending migrations           |
| `npm run migrate:down`          | Roll back the most recent migration    |
| `npm run migrate:create <name>` | Scaffold a new TypeScript migration    |
| `npm run typecheck`             | Type-check without emitting output     |
| `npm run lint`                  | ESLint (type-aware)                    |
| `npm run lint:fix`              | ESLint with autofix                    |
| `npm run format`                | Format with Prettier                   |
| `npm run format:check`          | Verify formatting                      |
| `npm test`                      | Placeholder until the test suite lands |

---

## 🗄️ Database

The schema (`company`, `device`, `users`, `airquality`, `temperature`, `soundlevel`, `position`, `pulse`) is owned by [`node-pg-migrate`](https://salsita.github.io/node-pg-migrate/) migrations in `migrations/`. Migrations are TypeScript files (loaded directly, no build step) and applied migrations are tracked in the `pgmigrations` table.

```bash
npm run migrate:up                      # apply pending migrations
npm run migrate:down                    # roll back the last migration
npm run migrate:create add-something    # scaffold migrations/<timestamp>_add-something.ts
```

All migration commands read the database URL from `CONNECTION_STRING`, so CI and other automation only need that variable set:

```bash
CONNECTION_STRING=postgres://user:pass@localhost:5432/testdb npm run migrate:up
```

Startup no longer touches the schema: `server.ts` calls `assertSchemaReady()` (`models/schema.ts`), which fails with a clear error naming the missing tables if migrations have not been applied.

All SQL lives in `repositories/` — one typed repository class per table, each taking a `Pool` in its constructor and returning the row types from `types/db.ts`.

---

## 🛠️ Tech Stack

- TypeScript
- Node.js + Express 5 (ESM)
- PostgreSQL via `pg`
- JWT (`jsonwebtoken`) + bcrypt
- Swagger / OpenAPI
- ESLint + Prettier
