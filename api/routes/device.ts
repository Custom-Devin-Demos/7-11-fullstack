import express from "express";
import type {
  AirQualityRow,
  DeviceRow,
  PositionRow,
  PulseRow,
  SoundLevelRow,
  TemperatureRow,
} from "../../types/db.js";
import type { DeviceIdParam } from "../../types/http.js";
import verifyJWT from "../../controllers/middleware/verifyJWT.js";
import { requireAdmin } from "../../controllers/middleware/requireRole.js";
import deviceAccessMiddleware from "../../controllers/middleware/deviceAccess.js";

const router = express.Router();

interface CreateDeviceBody {
  id?: string;
}

interface DeviceLatest {
  device_id: string;
  latest_temperature: string | null;
  latest_pulse: number | null;
  latest_smoke: string | null;
  latest_propane: string | null;
  latest_co2: string | null;
  latest_sound: number | null;
  latest_latitude: string | null;
  latest_longitude: string | null;
  latest_timestamp: Date | null;
}

router.get("/", verifyJWT, requireAdmin, async (req, res, next) => {
  try {
    const result = await req.pool.query<DeviceRow>("SELECT * FROM device");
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
      const result = await req.pool.query<DeviceLatest>(
        `SELECT
         $1 AS device_id,
         (SELECT temperature FROM temperature WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_temperature,
         (SELECT pulse FROM pulse WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_pulse,
         (SELECT smoke FROM airquality WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_smoke,
         (SELECT propane FROM airquality WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_propane,
         (SELECT co2 FROM airquality WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_co2,
         (SELECT sound FROM soundlevel WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_sound,
         (SELECT latitude FROM position WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_latitude,
         (SELECT longitude FROM position WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_longitude,
         (SELECT created_at FROM position WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1) AS latest_timestamp`,
        [id],
      );

      const latest = result.rows[0];

      if (!latest) {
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
      const [temperature, airquality, pulse, position, soundlevel] =
        await Promise.all([
          req.pool.query<TemperatureRow>(
            `SELECT temperature, created_at FROM temperature
           WHERE device_id = $1 ORDER BY created_at DESC LIMIT 50`,
            [id],
          ),
          req.pool.query<AirQualityRow>(
            `SELECT smoke, propane, co2, created_at FROM airquality
           WHERE device_id = $1 ORDER BY created_at DESC LIMIT 50`,
            [id],
          ),
          req.pool.query<PulseRow>(
            `SELECT pulse, created_at FROM pulse
           WHERE device_id = $1 ORDER BY created_at DESC LIMIT 50`,
            [id],
          ),
          req.pool.query<PositionRow>(
            `SELECT latitude, longitude, created_at FROM position
           WHERE device_id = $1 ORDER BY created_at DESC LIMIT 50`,
            [id],
          ),
          req.pool.query<SoundLevelRow>(
            `SELECT sound, created_at FROM soundlevel
           WHERE device_id = $1 ORDER BY created_at DESC LIMIT 50`,
            [id],
          ),
        ]);

      res.status(200).json({
        device_id: id,
        trend: {
          temperature: temperature.rows,
          airquality: airquality.rows,
          pulse: pulse.rows,
          position: position.rows,
          soundlevel: soundlevel.rows,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

router.post<Record<string, string>, unknown, CreateDeviceBody>(
  "/",
  verifyJWT,
  requireAdmin,
  async (req, res, next) => {
    const { id } = req.body;
    try {
      const result = await req.pool.query<DeviceRow>(
        `INSERT INTO device (id) VALUES ($1) RETURNING *`,
        [id],
      );
      res.status(201).json(result.rows[0]);
    } catch (err) {
      next(err);
    }
  },
);

export default router;
