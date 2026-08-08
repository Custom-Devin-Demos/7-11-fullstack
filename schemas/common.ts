import { z } from "zod";

export const PG_INT_MIN = -2147483648;
export const PG_INT_MAX = 2147483647;

/** `device(id)` is `VARCHAR(150)`. */
export const deviceIdSchema = z
  .string()
  .trim()
  .min(1, "must not be empty")
  .max(150, "must be at most 150 characters");

export const deviceIdParamSchema = z.object({ id: deviceIdSchema });
export type DeviceIdParams = z.infer<typeof deviceIdParamSchema>;

function decimalPlaces(value: number): number {
  const match = /^-?\d+(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(value.toString());
  if (!match) {
    return 0;
  }
  const fraction = match[1]?.length ?? 0;
  const exponent = match[2] ? Number(match[2]) : 0;
  return Math.max(fraction - exponent, 0);
}

/**
 * Mirrors a Postgres `DECIMAL(precision, scale)` column so out-of-range or
 * over-precise values are rejected with a 400 instead of failing in the
 * database (500) or being silently truncated.
 */
export function decimalColumn(
  precision: number,
  scale: number,
): z.ZodType<number> {
  const limit = 10 ** (precision - scale);
  return z
    .number()
    .finite("must be a finite number")
    .gt(-limit, `must be greater than ${String(-limit)}`)
    .lt(limit, `must be less than ${String(limit)}`)
    .refine(
      (value) => decimalPlaces(value) <= scale,
      `must have at most ${String(scale)} decimal places`,
    );
}

/** Mirrors a Postgres `INT` column. */
export const intColumn = z
  .number()
  .int("must be an integer")
  .min(PG_INT_MIN, `must be at least ${String(PG_INT_MIN)}`)
  .max(PG_INT_MAX, `must be at most ${String(PG_INT_MAX)}`);
