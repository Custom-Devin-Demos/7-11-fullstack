import express from "express";
import { SensorIngestService } from "../../services/sensorIngestService.js";
import type { SoundLevelRow } from "../../types/db.js";
import type { DeviceIdParam } from "../../types/http.js";

const router = express.Router();

interface CreateSoundBody {
  device_id?: string;
  sound?: number;
}

interface SoundLatest {
  device_id: string;
  latest_sound: number | null;
  latest_timestamp: Date | null;
}

router.get("/", async (req, res, next) => {
  try {
    const result = await req.pool.query<SoundLevelRow>(
      "SELECT * FROM soundlevel",
    );
    res.status(200).json(result.rows);
  } catch (err) {
    next(err);
  }
});

router.get<DeviceIdParam>("/:id/latest-data", async (req, res, next) => {
  const { id } = req.params;
  try {
    const result = await req.pool.query<SoundLatest>(
      `SELECT
         $1 AS device_id,
         (SELECT sound FROM soundlevel WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_sound,
         (SELECT created_at FROM soundlevel WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_timestamp`,
      [id],
    );

    const latest = result.rows[0];

    if (!latest || latest.latest_timestamp === null) {
      res
        .status(404)
        .json({ message: `No sound data found for device '${id}'` });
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
    const result = await req.pool.query<SoundLevelRow>(
      `SELECT sound, created_at
       FROM soundlevel
       WHERE device_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [id],
    );

    if (result.rows.length === 0) {
      res
        .status(404)
        .json({ message: `No sound trend found for device '${id}'` });
      return;
    }

    res.status(200).json({ device_id: id, trend: result.rows });
  } catch (err) {
    next(err);
  }
});

router.post<Record<string, string>, unknown, CreateSoundBody>(
  "/",
  async (req, res, next) => {
    const { device_id, sound } = req.body;
    try {
      if (!device_id) {
        res.status(400).json({ message: "device_id is required" });
        return;
      }
      const reading = await new SensorIngestService(req.pool).createSound({
        device_id,
        sound: sound ?? null,
      });
      res.status(201).json(reading);
    } catch (err) {
      next(err);
    }
  },
);

export default router;
