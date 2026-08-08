import type { Pool } from "pg";
import type { CompanyRow } from "../types/db.js";

export interface CreateCompanyInput {
  company_name: string | null;
}

export class CompanyRepository {
  constructor(private readonly pool: Pool) {}

  async findAll(): Promise<CompanyRow[]> {
    const result = await this.pool.query<CompanyRow>("SELECT * FROM company");
    return result.rows;
  }

  async findById(id: number): Promise<CompanyRow | null> {
    const result = await this.pool.query<CompanyRow>(
      "SELECT * FROM company WHERE id = $1",
      [id],
    );
    return result.rows[0] ?? null;
  }

  async create(input: CreateCompanyInput): Promise<CompanyRow> {
    const result = await this.pool.query<CompanyRow>(
      "INSERT INTO company (company_name) VALUES ($1) RETURNING *",
      [input.company_name],
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error("Failed to insert company");
    }
    return row;
  }
}
