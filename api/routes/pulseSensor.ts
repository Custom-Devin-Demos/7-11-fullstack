import express from "express";
import verifyJWT from "../../controllers/middleware/verifyJWT.js";
import {
  authorizeDeviceParam,
  canAccessDevice,
  isAdmin,
} from "../../controllers/middleware/deviceAccess.js";
import type { PulseRow } from "../../types/db.js";
import type { DeviceIdParam } from "../../types/http.js";

const router = express.Router();

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;
const TREND_LIMIT = 50;

interface CreatePulseBody {
  device_id?: string;
  pulse?: number;
}

interface PulseLatest {
  device_id: string;
  latest_pulse: number | null;
  latest_timestamp: Date | null;
}

function parsePositiveInt(value: unknown, fallback: number, max: number) {
  const parsed = typeof value === "string" ? Number.parseInt(value, 10) : NaN;

  if (!Number.isFinite(parsed) || parsed < 0) {
    return fallback;
  }

  return Math.min(parsed, max);
}

router.use(verifyJWT);

router.get("/", async (req, res, next) => {
  const limit = parsePositiveInt(req.query.limit, DEFAULT_LIMIT, MAX_LIMIT);
  const offset = parsePositiveInt(req.query.offset, 0, Number.MAX_SAFE_INTEGER);

  try {
    if (isAdmin(req)) {
      const result = await req.pool.query<PulseRow>(
        `SELECT * FROM pulse ORDER BY created_at DESC LIMIT $1 OFFSET $2`,
        [limit, offset],
      );
      res.status(200).json(result.rows);
      return;
    }

    const deviceId = req.user?.device_id;

    if (!deviceId) {
      res.status(200).json([]);
      return;
    }

    const result = await req.pool.query<PulseRow>(
      `SELECT * FROM pulse
       WHERE device_id = $1
       ORDER BY created_at DESC
       LIMIT $2 OFFSET $3`,
      [deviceId, limit, offset],
    );

    res.status(200).json(result.rows);
  } catch (err) {
    next(err);
  }
});

router.get<DeviceIdParam>(
  "/:id/latest-data",
  authorizeDeviceParam,
  async (req, res, next) => {
    const { id } = req.params;

    try {
      const result = await req.pool.query<PulseLatest>(
        `SELECT
         $1 AS device_id,
         (SELECT pulse FROM pulse WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_pulse,
         (SELECT created_at FROM pulse WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_timestamp`,
        [id],
      );

      const latest = result.rows[0];

      if (!latest || latest.latest_timestamp === null) {
        res.status(404).json({ message: `No data found for device '${id}'` });
        return;
      }

      res.status(200).json(latest);
    } catch (err) {
      next(err);
    }
  },
);

router.get<DeviceIdParam>(
  "/:id/trend",
  authorizeDeviceParam,
  async (req, res, next) => {
    const { id } = req.params;

    try {
      const result = await req.pool.query<PulseRow>(
        `SELECT pulse, created_at
         FROM pulse
         WHERE device_id = $1
         ORDER BY created_at DESC
         LIMIT $2`,
        [id, TREND_LIMIT],
      );

      if (result.rows.length === 0) {
        res
          .status(404)
          .json({ message: `No pulse trend found for device '${id}'` });
        return;
      }

      res.status(200).json({ device_id: id, trend: result.rows });
    } catch (err) {
      next(err);
    }
  },
);

router.post<Record<string, string>, unknown, CreatePulseBody>(
  "/",
  async (req, res, next) => {
    const { device_id, pulse } = req.body;

    if (typeof device_id !== "string" || typeof pulse !== "number") {
      res
        .status(400)
        .json({ error: "device_id (string) and pulse (number) are required." });
      return;
    }

    if (!canAccessDevice(req, device_id)) {
      res.status(403).json({ error: "Not authorized for this device." });
      return;
    }

    try {
      const result = await req.pool.query<PulseRow>(
        `INSERT INTO pulse (device_id, pulse)
         VALUES ($1, $2) RETURNING *`,
        [device_id, pulse],
      );
      res.status(201).json(result.rows[0]);
    } catch (err) {
      next(err);
    }
  },
);

export default router;
