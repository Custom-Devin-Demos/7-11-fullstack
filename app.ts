import express from "express";
import type { Express } from "express";
import errorHandler from "./controllers/middleware/errorHandler.js";
import loggerMiddleware from "./controllers/middleware/logger.js";
import { getPool } from "./models/db.js";

import airQualityRoute from "./api/routes/airQualitySensor.js";
import alertRoute from "./api/routes/alerts.js";
import companyRoute from "./api/routes/company.js";
import deviceRoute from "./api/routes/device.js";
import gpsRoute from "./api/routes/gpsSensor.js";
import pulseRoute from "./api/routes/pulseSensor.js";
import soundRoute from "./api/routes/soundSensor.js";
import tempRoute from "./api/routes/tempSensor.js";
import testErrorRoute from "./api/routes/testErrorRoute.js";
import usersRoute from "./api/routes/users.js";

export function createApp(): Express {
  const app = express();

  app.use(express.json());
  app.use(loggerMiddleware);
  app.use((req, _res, next) => {
    req.pool = getPool();
    next();
  });

  app.get("/", (_req, res) => {
    res.status(200).send("Hello, World!");
  });

  app.use("/error", testErrorRoute);
  app.use("/api/airQuality", airQualityRoute);
  app.use("/api/alerts", alertRoute);
  app.use("/api/gps", gpsRoute);
  app.use("/api/pulse", pulseRoute);
  app.use("/api/sound", soundRoute);
  app.use("/api/temp", tempRoute);
  app.use("/api/device", deviceRoute);
  app.use("/api/company", companyRoute);
  app.use("/api/users", usersRoute);

  app.use(errorHandler);

  return app;
}

export default createApp;
