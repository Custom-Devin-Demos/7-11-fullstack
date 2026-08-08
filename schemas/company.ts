import { z } from "zod";

export const createCompanyBodySchema = z.object({
  company_name: z
    .string()
    .trim()
    .min(1, "must not be empty")
    .max(255, "must be at most 255 characters"),
});
export type CreateCompanyBody = z.infer<typeof createCompanyBodySchema>;
