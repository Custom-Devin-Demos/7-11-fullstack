import express from "express";
import type { CompanyRow } from "../../types/db.js";
import verifyJWT from "../../controllers/middleware/verifyJWT.js";
import { requireAdmin } from "../../controllers/middleware/requireRole.js";

const router = express.Router();

interface CreateCompanyBody {
  company_name?: string;
}

router.get("/", verifyJWT, async (req, res, next) => {
  try {
    const result = await req.pool.query<CompanyRow>("SELECT * FROM company");
    res.status(200).json(result.rows);
  } catch (err) {
    next(err);
  }
});

router.post<Record<string, string>, unknown, CreateCompanyBody>(
  "/",
  verifyJWT,
  requireAdmin,
  async (req, res, next) => {
    const { company_name } = req.body;
    try {
      const result = await req.pool.query<CompanyRow>(
        `INSERT INTO company (company_name) VALUES ($1) RETURNING *`,
        [company_name],
      );
      res.status(201).json(result.rows[0]);
    } catch (err) {
      next(err);
    }
  },
);

export default router;
