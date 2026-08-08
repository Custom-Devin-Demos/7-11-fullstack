import type { Pool } from "pg";
import type { UserRow } from "../types/db.js";

export interface CreateUserInput {
  company_id: number | null;
  firstname: string | null;
  surname: string | null;
  password_hash: string;
  email: string;
  phonenumber: number | null;
  device_id: string | null;
  role: string;
}

export class UserRepository {
  constructor(private readonly pool: Pool) {}

  async findAll(): Promise<UserRow[]> {
    const result = await this.pool.query<UserRow>("SELECT * FROM users");
    return result.rows;
  }

  async findByEmail(email: string): Promise<UserRow | null> {
    const result = await this.pool.query<UserRow>(
      "SELECT * FROM users WHERE email = $1",
      [email],
    );
    return result.rows[0] ?? null;
  }

  async create(input: CreateUserInput): Promise<UserRow> {
    const result = await this.pool.query<UserRow>(
      `INSERT INTO users (company_id, firstname, surname, password_hash, email, phonenumber, device_id, role)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [
        input.company_id,
        input.firstname,
        input.surname,
        input.password_hash,
        input.email,
        input.phonenumber,
        input.device_id,
        input.role,
      ],
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error("Failed to insert user");
    }
    return row;
  }
}
