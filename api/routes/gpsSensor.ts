import express from "express";
import type { PositionRow } from "../../types/db.js";
import type { DeviceIdParam } from "../../types/http.js";
import verifyJWT from "../../controllers/middleware/verifyJWT.js";
import { requireAdmin } from "../../controllers/middleware/requireRole.js";
import deviceAccessMiddleware from "../../controllers/middleware/deviceAccess.js";

const router = express.Router();

interface CreatePositionBody {
  device_id?: string;
  latitude?: number;
  longitude?: number;
}

interface PositionLatest {
  device_id: string;
  latest_longitude: string | null;
  latest_latitude: string | null;
  latest_timestamp: Date | null;
}

router.get("/", verifyJWT, requireAdmin, async (req, res, next) => {
  try {
    const result = await req.pool.query<PositionRow>("SELECT * FROM position");
    res.status(200).json(result.rows);
  } catch (err) {
    next(err);
  }
});

router.get<DeviceIdParam>(
  "/:id/latest-data",
  verifyJWT,
  deviceAccessMiddleware,
  async (req, res, next) => {
    const { id } = req.params;

    try {
      const result = await req.pool.query<PositionLatest>(
        `SELECT
         $1 AS device_id,
         (SELECT longitude FROM position WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_longitude,
         (SELECT latitude FROM position WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_latitude,
         (SELECT created_at FROM position WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_timestamp`,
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
  verifyJWT,
  deviceAccessMiddleware,
  async (req, res, next) => {
    const { id } = req.params;

    try {
      const result = await req.pool.query<PositionRow>(
        `SELECT longitude, latitude, created_at
       FROM position
       WHERE device_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
        [id],
      );

      if (result.rows.length === 0) {
        res
          .status(404)
          .json({ message: `No gps trend found for device '${id}'` });
        return;
      }

      res.status(200).json({ device_id: id, trend: result.rows });
    } catch (err) {
      next(err);
    }
  },
);

router.post<Record<string, string>, unknown, CreatePositionBody>(
  "/",
  verifyJWT,
  deviceAccessMiddleware,
  async (req, res, next) => {
    const { device_id, latitude, longitude } = req.body;
    try {
      const result = await req.pool.query<PositionRow>(
        `INSERT INTO position (device_id, latitude, longitude)
         VALUES ($1, $2, $3) RETURNING *`,
        [device_id, latitude, longitude],
      );
      res.status(201).json(result.rows[0]);
    } catch (err) {
      next(err);
    }
  },
);

export default router;
