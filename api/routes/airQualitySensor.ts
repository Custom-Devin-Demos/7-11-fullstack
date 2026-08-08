import express from "express";
import {
  createAirQuality,
  getAirQualityTrend,
  getLatestAirQuality,
  listAirQuality,
} from "../../controllers/airQualityController.js";
import { validate } from "../../controllers/middleware/validate.js";
import { deviceIdParamSchema } from "../../schemas/common.js";
import { createAirQualityBodySchema } from "../../schemas/sensors.js";

const router = express.Router();

router.get("/", listAirQuality);
router.get(
  "/:id/latest-data",
  validate({ params: deviceIdParamSchema }),
  getLatestAirQuality,
);
router.get(
  "/:id/trend",
  validate({ params: deviceIdParamSchema }),
  getAirQualityTrend,
);
router.post(
  "/",
  validate({ body: createAirQualityBodySchema }),
  createAirQuality,
);

export default router;
