import { z } from "zod";
import { deviceIdSchema, intColumn } from "./common.js";

export const USER_ROLES = ["user", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** bcrypt only considers the first 72 bytes of a password. */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

export const registerBodySchema = z.object({
  email: z
    .email("must be a valid email address")
    .max(100, "must be at most 100 characters"),
  password: z
    .string()
    .min(
      PASSWORD_MIN_LENGTH,
      `must be at least ${String(PASSWORD_MIN_LENGTH)} characters`,
    )
    .max(
      PASSWORD_MAX_LENGTH,
      `must be at most ${String(PASSWORD_MAX_LENGTH)} characters`,
    ),
  company_id: intColumn
    .positive("must be a positive integer")
    .nullable()
    .default(null),
  firstname: z
    .string()
    .trim()
    .min(1, "must not be empty")
    .max(50, "must be at most 50 characters")
    .nullable()
    .default(null),
  surname: z
    .string()
    .trim()
    .min(1, "must not be empty")
    .max(50, "must be at most 50 characters")
    .nullable()
    .default(null),
  // users.phonenumber is a Postgres INTEGER column.
  phonenumber: intColumn
    .positive("must be a positive integer")
    .nullable()
    .default(null),
  device_id: deviceIdSchema.nullable().default(null),
  role: z.enum(USER_ROLES).default("user"),
});
export type RegisterBody = z.infer<typeof registerBodySchema>;

export const loginBodySchema = z.object({
  email: z.string().trim().min(1, "must not be empty"),
  password: z.string().min(1, "must not be empty"),
});
export type LoginBody = z.infer<typeof loginBodySchema>;
