import { Pool } from "pg";
import { getConfig } from "../config/env.js";

let pool: Pool | undefined;

export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({ connectionString: getConfig().connectionString });
  }
  return pool;
}

export default getPool;
