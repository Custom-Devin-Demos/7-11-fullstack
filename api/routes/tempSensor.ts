import express from "express";
import { SensorIngestService } from "../../services/sensorIngestService.js";
import type { TemperatureRow } from "../../types/db.js";
import type { DeviceIdParam } from "../../types/http.js";

const router = express.Router();

interface CreateTemperatureBody {
  device_id?: string;
  temperature?: number;
}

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

router.get<DeviceIdParam>("/:id/latest-data", async (req, res, next) => {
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
});

router.get<DeviceIdParam>("/:id/trend", async (req, res, next) => {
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
});

router.post<Record<string, string>, unknown, CreateTemperatureBody>(
  "/",
  async (req, res, next) => {
    const { device_id, temperature } = req.body;
    try {
      if (!device_id) {
        res.status(400).json({ message: "device_id is required" });
        return;
      }
      const reading = await new SensorIngestService(
        req.pool,
      ).createTemperature({
        device_id,
        temperature: temperature ?? null,
      });
      res.status(201).json(reading);
    } catch (err) {
      next(err);
    }
  },
);

export default router;
