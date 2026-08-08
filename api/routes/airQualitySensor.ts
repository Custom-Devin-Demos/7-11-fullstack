import express from "express";
import {
  createAirQuality,
  getAirQualityTrend,
  getLatestAirQuality,
  listAirQuality,
} from "../../controllers/airQualityController.js";
import verifyJWT from "../../controllers/middleware/verifyJWT.js";
import { requireAdmin } from "../../controllers/middleware/requireRole.js";
import deviceAccessMiddleware from "../../controllers/middleware/deviceAccess.js";

const router = express.Router();

router.get("/", verifyJWT, requireAdmin, listAirQuality);
router.get(
  "/:id/latest-data",
  verifyJWT,
  deviceAccessMiddleware,
  getLatestAirQuality,
);
router.get("/:id/trend", verifyJWT, deviceAccessMiddleware, getAirQualityTrend);
router.post("/", verifyJWT, deviceAccessMiddleware, createAirQuality);

export default router;
