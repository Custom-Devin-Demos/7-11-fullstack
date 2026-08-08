import express from "express";
import type { PulseRow } from "../../types/db.js";
import type { DeviceIdParam } from "../../types/http.js";
import { validate } from "../../controllers/middleware/validate.js";
import { deviceIdParamSchema } from "../../schemas/common.js";
import {
  createPulseBodySchema,
  type CreatePulseBody,
} from "../../schemas/sensors.js";

const router = express.Router();

interface PulseLatest {
  device_id: string;
  latest_pulse: number | null;
  latest_timestamp: Date | null;
}

router.get("/", async (req, res, next) => {
  try {
    const result = await req.pool.query<PulseRow>("SELECT * FROM pulse");
    res.status(200).json(result.rows);
  } catch (err) {
    next(err);
  }
});

router.get<DeviceIdParam>(
  "/:id/latest-data",
  validate({ params: deviceIdParamSchema }),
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
  validate({ params: deviceIdParamSchema }),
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
  validate({ body: createPulseBodySchema }),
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
