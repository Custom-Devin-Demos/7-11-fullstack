import express from "express";
import type { PulseRow } from "../../types/db.js";
import type { DeviceIdParam } from "../../types/http.js";
import verifyJWT from "../../controllers/middleware/verifyJWT.js";
import { requireAdmin } from "../../controllers/middleware/requireRole.js";
import deviceAccessMiddleware from "../../controllers/middleware/deviceAccess.js";

const router = express.Router();

interface CreatePulseBody {
  device_id?: string;
  pulse?: number;
}

interface PulseLatest {
  device_id: string;
  latest_pulse: number | null;
  latest_timestamp: Date | null;
}

router.get("/", verifyJWT, requireAdmin, async (req, res, next) => {
  try {
    const result = await req.pool.query<PulseRow>("SELECT * FROM pulse");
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
  verifyJWT,
  deviceAccessMiddleware,
  async (req, res, next) => {
    const { id } = req.params;

    try {
      const result = await req.pool.query<PulseRow>(
        `SELECT pulse, created_at
       FROM pulse
       WHERE device_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
        [id],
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
  verifyJWT,
  deviceAccessMiddleware,
  async (req, res, next) => {
    const { device_id, pulse } = req.body;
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
