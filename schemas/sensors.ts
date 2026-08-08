import { z } from "zod";
import { decimalColumn, deviceIdSchema, intColumn } from "./common.js";

/** `airquality.smoke|propane|co2` are `DECIMAL(9,2)`. */
const airQualityMeasurement = decimalColumn(9, 2);

export const createAirQualityBodySchema = z.object({
  device_id: deviceIdSchema,
  smoke: airQualityMeasurement.nullable().default(null),
  propane: airQualityMeasurement.nullable().default(null),
  co2: airQualityMeasurement.nullable().default(null),
});
export type CreateAirQualityBody = z.infer<typeof createAirQualityBodySchema>;

/** `temperature.temperature` is `DECIMAL(5,2)`. */
export const createTemperatureBodySchema = z.object({
  device_id: deviceIdSchema,
  temperature: decimalColumn(5, 2),
});
export type CreateTemperatureBody = z.infer<typeof createTemperatureBodySchema>;

/** `soundlevel.sound` is `INT`. */
export const createSoundBodySchema = z.object({
  device_id: deviceIdSchema,
  sound: intColumn.min(0, "must be at least 0"),
});
export type CreateSoundBody = z.infer<typeof createSoundBodySchema>;

/** `pulse.pulse` is `INT`. */
export const createPulseBodySchema = z.object({
  device_id: deviceIdSchema,
  pulse: intColumn.min(0, "must be at least 0"),
});
export type CreatePulseBody = z.infer<typeof createPulseBodySchema>;

/** `position.latitude|longitude` are `DECIMAL(9,6)`. */
const coordinate = decimalColumn(9, 6);

export const createPositionBodySchema = z.object({
  device_id: deviceIdSchema,
  latitude: coordinate.refine(
    (value) => value >= -90 && value <= 90,
    "must be between -90 and 90",
  ),
  longitude: coordinate.refine(
    (value) => value >= -180 && value <= 180,
    "must be between -180 and 180",
  ),
});
export type CreatePositionBody = z.infer<typeof createPositionBodySchema>;
