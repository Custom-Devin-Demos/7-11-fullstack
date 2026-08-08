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

Sensor writes also pass through the alerting engine in the service layer (see [Alerting](#-alerting)), which evaluates each reading against configurable thresholds and pushes breaches to subscribed clients over a WebSocket.

Middleware order in `app.ts`: `express.json()` → `loggerMiddleware` (Morgan → `access.log`) → pool injector (`req.pool`) → routers → `errorHandler` (→ `error.log`).

---

## 📁 Project Structure

```
7-11-fullstack/
├── api/
│   ├── routes/                     # HTTP routing only
│   │   ├── airQualitySensor.ts
│   │   ├── alerts.ts               # Alert history + config (JWT)
│   │   ├── company.ts
│   │   ├── device.ts
│   │   ├── gpsSensor.ts
│   │   ├── pulseSensor.ts
│   │   ├── soundSensor.ts
│   │   ├── tempSensor.ts
│   │   ├── testErrorRoute.ts       # Route that throws, to exercise errorHandler
│   │   └── users.ts
│   └── ws/
│       └── alertSocket.ts          # Live alert channel (WebSocket)
│
├── controllers/
│   ├── airQualityController.ts     # Reference controller
│   ├── alertController.ts          # Alert history + threshold config
│   └── middleware/
│       ├── errorHandler.ts         # Global error handler → error.log
│       ├── logger.ts               # Morgan request logger → access.log
│       └── verifyJWT.ts            # JWT authentication middleware
│
├── services/
│   ├── airQualityService.ts        # Business logic for the reference slice
│   ├── sensorIngestService.ts      # Write path for the not-yet-migrated sensors
│   └── alerting/
│       ├── alertBus.ts             # In-process fan-out to the live channel
│       ├── alertEvaluator.ts       # Pure threshold evaluation
│       └── alertService.ts         # Evaluate → persist → publish
│
├── repositories/
│   ├── airQualityRepository.ts     # SQL for the reference slice
│   ├── alertRepository.ts          # Alert history SQL
│   └── sensorReadingRepository.ts  # Insert SQL for temp/sound/pulse/position
│
├── models/
│   ├── db.ts                       # Lazily created shared pg Pool
│   └── setupDB.ts                  # Idempotent schema bootstrap
│
├── config/
│   ├── alerting.ts                 # Alert thresholds (defaults + overrides)
│   └── env.ts                      # dotenv load + required env validation
│
├── tests/                          # Vitest unit + end-to-end tests
│
├── types/
│   ├── alerts.ts                   # Alert + live-channel wire format
│   ├── db.ts                       # Row types for all 9 tables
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
| Alerts      | `/api/alerts`                 | `GET` (JWT)   |
| Alerts      | `/api/alerts/config`          | `GET` (JWT)   |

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
| `npm test`             | Run the Vitest suite once          |
| `npm run test:watch`   | Run Vitest in watch mode           |

---

## 🗄️ Database

`models/setupDB.ts` creates the schema on startup (`company`, `device`, `users`, `airquality`, `temperature`, `soundlevel`, `position`, `pulse`, `alert`) using `CREATE TABLE IF NOT EXISTS`. This will be replaced by real migrations.

---

## 🚨 Alerting

Every sensor write goes through the service layer, which evaluates the reading against the configured thresholds. A breach becomes an **alert**: it is stored in the `alert` table and pushed to subscribed clients over a WebSocket in the same request.

```
POST /api/temp → SensorIngestService → repository insert
                                    → AlertService → alert table
                                                  → alertBus → ws://…/ws/alerts
```

Alert handling never fails an ingestion: if persisting an alert fails it is logged and still pushed, and the reading is still stored.

### 📐 Thresholds

Rules live in `config/alerting.ts`. Each rule has a `metric`, a `comparison` (`above` or `below`) and two levels, `warning` and `critical` — the most severe match wins.

| Sensor        | Rule               | Metric                 | Comparison | Warning | Critical | Unit |
| ------------- | ------------------ | ---------------------- | ---------- | ------- | -------- | ---- |
| `airquality`  | `smoke`            | `smoke`                | above      | 50      | 100      | ppm  |
| `airquality`  | `propane`          | `propane`              | above      | 300     | 600      | ppm  |
| `airquality`  | `co2`              | `co2`                  | above      | 1000    | 2000     | ppm  |
| `temperature` | `temperature_high` | `temperature`          | above      | 35      | 45       | C    |
| `temperature` | `temperature_low`  | `temperature`          | below      | 5       | -5       | C    |
| `soundlevel`  | `sound`            | `sound`                | above      | 85      | 100      | dB   |
| `pulse`       | `pulse_high`       | `pulse`                | above      | 120     | 160      | bpm  |
| `pulse`       | `pulse_low`        | `pulse`                | below      | 50      | 40       | bpm  |
| `position`    | `geofence`         | `distance_from_center` | above      | _off_   | _off_    | m    |

**Position rule:** a simple geofence. The great-circle distance between the reading and the configured centre is the metric; the warning/critical radii are the thresholds. It is **disabled until a centre is configured**, because there is no sensible default location.

### ⚙️ Configuration

Two environment variables:

| Variable           | Default | Description                                                 |
| ------------------ | ------- | ----------------------------------------------------------- |
| `ALERTING_ENABLED` | `true`  | Set to `false` to skip evaluation entirely.                 |
| `ALERT_THRESHOLDS` | unset   | JSON with partial overrides of the table above (see below). |

`ALERT_THRESHOLDS` is merged on top of the defaults, so you only specify what changes. `devices` entries override the global values for one device:

```json
{
  "rules": {
    "soundlevel": { "sound": { "warning": 70, "critical": 90 } }
  },
  "geofence": {
    "latitude": 59.3293,
    "longitude": 18.0686,
    "warningRadiusMeters": 500,
    "criticalRadiusMeters": 2000
  },
  "devices": {
    "device-1": {
      "rules": {
        "pulse": { "pulse_high": { "warning": 100, "critical": 140 } }
      },
      "geofence": null
    }
  }
}
```

A new rule (one that is not in the defaults) needs all of `metric`, `comparison`, `warning` and `critical`; incomplete definitions are ignored. Invalid JSON fails fast.

`GET /api/alerts/config?device_id=…` returns the effective rules for a device, so clients never have to hardcode them.

### 🔌 Live channel

```
ws://localhost:8000/ws/alerts?token=<JWT>
```

WebSocket is used rather than SSE because clients talk back: they change which devices they follow over the same connection.

- **Auth is required.** Pass the JWT as `?token=` or as an `Authorization: Bearer …` header; it is verified with `JWT_SECRET`, exactly like `verifyJWT`. Unauthenticated upgrades are rejected with `401` before the socket opens.
- A token carrying a `device_id` may only subscribe to that device and starts subscribed to it. Tokens with `role: "admin"` (or no `device_id`) may subscribe to any device.
- Multiple concurrent subscribers are supported; the server pings every 30 s and drops unresponsive sockets.

Every frame carries `version` (`ALERT_PROTOCOL_VERSION`, currently `1`) — clients should ignore versions they do not understand. Client frames:

```json
{ "type": "subscribe",   "device_ids": ["device-1"] }
{ "type": "unsubscribe", "device_ids": ["device-1"] }
{ "type": "ping" }
```

Server frames: `welcome`, `subscribed`, `alert`, `error`, `pong`. An alert looks like:

```json
{
  "version": 1,
  "type": "alert",
  "alert": {
    "version": 1,
    "id": "temperature:temperature_high:device-1:2026-01-01T00:00:00.000Z",
    "severity": "critical",
    "device_id": "device-1",
    "sensor": "temperature",
    "rule": "temperature_high",
    "metric": "temperature",
    "value": 99,
    "threshold": 45,
    "comparison": "above",
    "unit": "C",
    "message": "CRITICAL: temperature on device 'device-1' is 99 C, above the critical threshold of 45 C",
    "created_at": "2026-01-01T00:00:00.000Z"
  }
}
```

### 🗂️ Alert history

`GET /api/alerts` (JWT) returns `{ version, alerts }`, newest first. Query parameters: `device_id`, `sensor`, `severity` (`warning` | `critical`) and `limit` (default 50, max 200). Non-admin tokens are restricted to their own `device_id`.

---

## 🧪 Tests

`npm test` runs Vitest: unit tests for threshold evaluation and an end-to-end test that ingests a breaching reading and asserts the alert is pushed over the WebSocket. The end-to-end test needs `CONNECTION_STRING` to point at a reachable database and is skipped when it does not. Tests are type-checked through `tsconfig.test.json` (`npm run typecheck` covers them).

---

## 🛠️ Tech Stack

- TypeScript
- Node.js + Express 5 (ESM)
- PostgreSQL via `pg`
- JWT (`jsonwebtoken`) + bcrypt
- Swagger / OpenAPI
- WebSockets via `ws`
- Vitest
- ESLint + Prettier
