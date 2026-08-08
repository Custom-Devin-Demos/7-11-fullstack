# 📱 Sensor Monitor (mobile)

Expo / React Native (TypeScript) client for the sensor API in the repository root. It is a **separate npm package**: its dependencies, ESLint, Prettier and TypeScript configuration are local to `mobile/` and never affect the API's `build`, `typecheck`, `lint` or `format:check`.

## Screens

| Screen        | Data                                                                                 |
| ------------- | ------------------------------------------------------------------------------------ |
| Sign in       | `POST /api/users/login`; the JWT is stored with `expo-secure-store`                  |
| Devices       | `GET /api/device`, annotated with the live alert count per device                    |
| Device detail | `GET /api/device/:id/latest-data` + `GET /api/device/:id/trend` (last 50 per sensor) |
| Alerts        | Live alert feed with channel status (`Live` / `Connecting` / `Disconnected`)         |

Every authenticated request sends `Authorization: Bearer <token>`; a `401`/`403` clears the stored token and returns to sign in.

## Running it

```bash
cd mobile
npm install
cp .env.example .env          # optional; defaults to http://localhost:8000

npm start                     # Expo dev server (choose a target)
npm run android               # Android emulator/device
npm run web                   # browser target, handy for quick visual checks
```

The API must be running (see the root README). Note that `10.0.2.2` is the host machine as seen from the Android emulator, so use `EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:8000` there.

The browser target additionally needs the API to allow cross-origin requests; native builds do not, since they are not subject to CORS.

## Configuration

All configuration is read in `src/config.ts` from `EXPO_PUBLIC_*` variables (Expo loads `mobile/.env` automatically):

| Variable                     | Default                 | Purpose                                                        |
| ---------------------------- | ----------------------- | -------------------------------------------------------------- |
| `EXPO_PUBLIC_API_BASE_URL`   | `http://localhost:8000` | Base URL of the REST API                                       |
| `EXPO_PUBLIC_ALERTS_URL`     | _unset_                 | WebSocket URL of the live alert channel; unset = REST fallback |
| `EXPO_PUBLIC_ALERTS_POLL_MS` | `5000`                  | Poll interval of the REST fallback alert channel               |

## Scripts

| Command                | Description                       |
| ---------------------- | --------------------------------- |
| `npm start`            | Expo dev server                   |
| `npm run android`      | Run on an Android emulator/device |
| `npm run web`          | Run the web target                |
| `npm run typecheck`    | `tsc --noEmit`                    |
| `npm run lint`         | ESLint (`eslint-config-expo`)     |
| `npm run format`       | Prettier                          |
| `npm run format:check` | Verify formatting                 |

## Structure

```
mobile/
├── App.tsx                       # Tab shell: Devices | Alerts, sign-out
└── src/
    ├── api/
    │   ├── client.ts             # SensorApi interface + REST implementation
    │   └── types.ts              # Response shapes; toNumber() for DECIMAL-as-string
    ├── alerts/
    │   ├── channel.ts            # AlertChannel/Alert contracts
    │   ├── pushChannel.ts        # WebSocket push channel
    │   ├── pollingChannel.ts     # REST fallback: threshold alerts from latest-data
    │   ├── index.ts              # Chooses push vs. fallback
    │   └── AlertsContext.tsx     # Owns the channel, exposes alerts + status
    ├── auth/                     # Secure token storage and auth state
    ├── components/               # SVG line chart, loading/empty/error states
    ├── hooks/useAsyncData.ts     # Load/refresh/retry state for a fetcher
    ├── screens/
    └── config.ts
```

## Adapter seams (pending sibling workstreams)

Two boundaries are intentionally thin so the real implementations can be dropped in without touching any screen:

- **Typed API client** — `src/api/client.ts` exports `api: SensorApi`, currently the hand-written `restSensorApi` with response shapes mirrored in `src/api/types.ts`. When the generated OpenAPI client lands, re-export its models from `types.ts` and assign the generated client to `api`.
- **Live alert channel** — `src/alerts/index.ts` returns the WebSocket `createPushAlertChannel` when `EXPO_PUBLIC_ALERTS_URL` is set, and otherwise the REST `createPollingAlertChannel`, which derives threshold alerts (thresholds live in `src/config.ts`) from `latest-data`. The alerts screen labels which one is active. React Native has no `EventSource`, so an SSE server would need a streaming-fetch transport in `pushChannel.ts`.

## Sensor value parsing

`pg` serialises `DECIMAL` columns as strings (`"20.80"`), so numeric sensor fields are typed `string | null` and parsed with `toNumber()` before being charted or compared against thresholds.
