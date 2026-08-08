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
│       ├── deviceAccess.ts         # Restricts callers to their own device_id
│       ├── errorHandler.ts         # Global error handler → error.log
│       ├── logger.ts               # Morgan request logger → access.log
│       ├── requireRole.ts          # Role-based access control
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
├── tests/
│   └── auth.test.ts                # Vitest + supertest coverage of the auth paths
│
├── docs/
│   ├── swagger.ts                  # Swagger UI setup, served at /api-docs
│   └── *Swagger.js                 # JSDoc OpenAPI annotations per resource
│
├── .env.example                    # Required environment variables
├── eslint.config.js                # ESLint (typed) + Prettier compatibility
├── .prettierrc.json
├── tsconfig.json                   # Type-check + lint config (includes tests)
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

Both `CONNECTION_STRING` and `JWT_SECRET` are **required** — the server fails fast at startup if either is missing. `JWT_EXPIRES_IN` is optional and defaults to `1h`.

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

| Resource    | Endpoint                      | Methods       | Access                 |
| ----------- | ----------------------------- | ------------- | ---------------------- |
| Company     | `/api/company`                | `GET`         | any authenticated user |
| Company     | `/api/company`                | `POST`        | admin                  |
| Users       | `/api/users`                  | `GET`         | admin                  |
| Users       | `/api/users/register`         | `POST`        | public                 |
| Users       | `/api/users/login`            | `POST`        | public                 |
| Users       | `/api/users/protected`        | `GET`         | any authenticated user |
| Device      | `/api/device`                 | `GET`         | admin                  |
| Device      | `/api/device`                 | `POST`        | admin                  |
| Device      | `/api/device/:id/latest-data` | `GET`         | own device or admin    |
| Device      | `/api/device/:id/trend`       | `GET`         | own device or admin    |
| Air Quality | `/api/airQuality`             | `GET`, `POST` | see sensor rules below |
| GPS         | `/api/gps`                    | `GET`, `POST` | see sensor rules below |
| Pulse       | `/api/pulse`                  | `GET`, `POST` | see sensor rules below |
| Sound       | `/api/sound`                  | `GET`, `POST` | see sensor rules below |
| Temperature | `/api/temp`                   | `GET`, `POST` | see sensor rules below |

Every sensor resource also exposes `/:id/latest-data` (most recent values for a device) and `/:id/trend` (last 50 readings).

---

## 🔐 Authentication & Authorization

Every endpoint except `POST /api/users/register` and `POST /api/users/login` requires a JWT, sent as a bearer token:

```bash
curl http://localhost:8000/api/temp/device-1/trend \
  -H "Authorization: Bearer $TOKEN"
```

A token is issued by `POST /api/users/login` and carries `{ email, device_id, role }`. It is signed with `JWT_SECRET` and expires after `JWT_EXPIRES_IN` (default `1h`).

### Middleware

| Middleware               | File                                     | Responsibility                                                         |
| ------------------------ | ---------------------------------------- | ---------------------------------------------------------------------- |
| `verifyJWT`              | `controllers/middleware/verifyJWT.ts`    | Validates the bearer token and populates `req.user`                    |
| `requireRole(...roles)`  | `controllers/middleware/requireRole.ts`  | Allows only the listed roles (`requireAdmin` = `requireRole("admin")`) |
| `deviceAccessMiddleware` | `controllers/middleware/deviceAccess.ts` | Restricts a caller to the `device_id` on their own user record         |

### Status codes

| Situation                                      | Status |
| ---------------------------------------------- | ------ |
| Missing, malformed, invalid or expired token   | `401`  |
| Valid token, but role or device is not allowed | `403`  |

Auth failures are raised as `HttpError` and rendered by `errorHandler`, which surfaces the message for 4xx responses (`{ "error": "..." }`) while keeping 5xx responses generic.

### Role matrix

Roles live in the `users.role` column (`'user'` by default, `'admin'` set by an operator directly in the database — `POST /api/users/register` always creates a `'user'` and ignores any client-supplied role).

| Operation                                            | `user`          | `admin` |
| ---------------------------------------------------- | --------------- | ------- |
| `POST /api/users/register`, `POST /api/users/login`  | public          | public  |
| `GET /api/users`                                     | ❌ 403          | ✅      |
| `GET /api/users/protected`                           | ✅              | ✅      |
| `GET /api/company`                                   | ✅              | ✅      |
| `POST /api/company`, `GET`/`POST /api/device`        | ❌ 403          | ✅      |
| `GET /api/<sensor>` (all readings, every device)     | ❌ 403          | ✅      |
| `GET /api/<sensor>/:id/latest-data`, `.../:id/trend` | own `device_id` | any     |
| `POST /api/<sensor>` (ingestion)                     | own `device_id` | any     |
| `GET /api/device/:id/latest-data`, `.../:id/trend`   | own `device_id` | any     |

### Device-scoped access

Sensor ingestion uses **user JWTs** — there is no separate device credential. A device is expected to authenticate as the user it belongs to, and `deviceAccessMiddleware` then enforces the binding:

1. Admins pass through for any device.
2. Otherwise the target device is taken from `:id` in the path, falling back to `device_id` in the body.
3. If no device is identifiable, the request fails with `400`; if it differs from `req.user.device_id`, with `403`.

This keeps ingestion and reads on the same credential model. Introducing dedicated device tokens is deliberately left out of scope.

### Never leaking password hashes

`GET /api/users` selects explicit columns matching `PublicUser` in `types/db.ts`; `password_hash` is only read inside the login handler, for the bcrypt comparison, and is never part of a response body.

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

## 🧪 Tests

```bash
npm test
```

`tests/auth.test.ts` covers the auth paths (401/403 behaviour, role checks, device scoping, no hash leakage) with Vitest + supertest, mocking the `pg` pool so no database is needed.

---

## 🛠️ Tech Stack

- TypeScript
- Node.js + Express 5 (ESM)
- PostgreSQL via `pg`
- JWT (`jsonwebtoken`) + bcrypt
- Swagger / OpenAPI
- ESLint + Prettier
