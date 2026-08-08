import { z } from "zod";
import { deviceIdSchema } from "./common.js";

export const createDeviceBodySchema = z.object({
  id: deviceIdSchema,
});
export type CreateDeviceBody = z.infer<typeof createDeviceBodySchema>;
