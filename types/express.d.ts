import type { Pool } from "pg";
import type { AuthPayload } from "./http.js";

declare global {
  namespace Express {
    interface Request {
      pool: Pool;
      user?: AuthPayload;
    }
  }
}

export {};
