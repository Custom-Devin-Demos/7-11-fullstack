import express from "express";
import {
  createAirQuality,
  getAirQualityTrend,
  getLatestAirQuality,
  listAirQuality,
} from "../../controllers/airQualityController.js";

const router = express.Router();

router.get("/", listAirQuality);
router.get("/:id/latest-data", getLatestAirQuality);
router.get("/:id/trend", getAirQualityTrend);
router.post("/", createAirQuality);

export default router;
