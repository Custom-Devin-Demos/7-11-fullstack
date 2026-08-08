import type { Request, Response, NextFunction } from "express";
import { AirQualityService } from "../services/airQualityService.js";
import { HttpError } from "../types/http.js";
import type { DeviceIdParam } from "../types/http.js";

interface CreateAirQualityBody {
  device_id?: string;
  smoke?: number;
  propane?: number;
  co2?: number;
}

function handle(err: unknown, res: Response, next: NextFunction): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ message: err.message });
    return;
  }
  next(err);
}

export async function listAirQuality(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const readings = await new AirQualityService(req.pool).listReadings();
    res.status(200).json(readings);
  } catch (err) {
    handle(err, res, next);
  }
}

export async function getLatestAirQuality(
  req: Request<DeviceIdParam>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const latest = await new AirQualityService(req.pool).getLatest(
      req.params.id,
    );
    res.status(200).json(latest);
  } catch (err) {
    handle(err, res, next);
  }
}

export async function getAirQualityTrend(
  req: Request<DeviceIdParam>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const trend = await new AirQualityService(req.pool).getTrend(req.params.id);
    res.status(200).json(trend);
  } catch (err) {
    handle(err, res, next);
  }
}

export async function createAirQuality(
  req: Request<Record<string, string>, unknown, CreateAirQualityBody>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const { device_id, smoke, propane, co2 } = req.body;
  try {
    if (!device_id) {
      throw new HttpError(400, "device_id is required");
    }
    const reading = await new AirQualityService(req.pool).createReading({
      device_id,
      smoke: smoke ?? null,
      propane: propane ?? null,
      co2: co2 ?? null,
    });
    res.status(201).json(reading);
  } catch (err) {
    handle(err, res, next);
  }
}
