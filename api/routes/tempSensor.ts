import express from "express";
import type { TemperatureRow } from "../../types/db.js";
import type { DeviceIdParam } from "../../types/http.js";
import { validate } from "../../controllers/middleware/validate.js";
import { deviceIdParamSchema } from "../../schemas/common.js";
import {
  createTemperatureBodySchema,
  type CreateTemperatureBody,
} from "../../schemas/sensors.js";

const router = express.Router();

interface TemperatureLatest {
  device_id: string;
  latest_temperature: string | null;
  latest_timestamp: Date | null;
}

router.get("/", async (req, res, next) => {
  try {
    const result = await req.pool.query<TemperatureRow>(
      "SELECT * FROM temperature",
    );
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
      const result = await req.pool.query<TemperatureLatest>(
        `SELECT
         $1 AS device_id,
         (SELECT temperature FROM temperature WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_temperature,
         (SELECT created_at FROM temperature WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_timestamp`,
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
      const result = await req.pool.query<TemperatureRow>(
        `SELECT temperature, created_at
       FROM temperature
       WHERE device_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
        [id],
      );

      if (result.rows.length === 0) {
        res
          .status(404)
          .json({ message: `No temperature trend found for device '${id}'` });
        return;
      }

      res.status(200).json({ device_id: id, trend: result.rows });
    } catch (err) {
      next(err);
    }
  },
);

router.post<Record<string, string>, unknown, CreateTemperatureBody>(
  "/",
  validate({ body: createTemperatureBodySchema }),
  async (req, res, next) => {
    const { device_id, temperature } = req.body;
    try {
      const result = await req.pool.query<TemperatureRow>(
        `INSERT INTO temperature (device_id, temperature)
         VALUES ($1, $2) RETURNING *`,
        [device_id, temperature],
      );
      res.status(201).json(result.rows[0]);
    } catch (err) {
      next(err);
    }
  },
);

export default router;
