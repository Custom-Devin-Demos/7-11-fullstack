import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import verifyJWT from "../../controllers/middleware/verifyJWT.js";
import requireRole from "../../controllers/middleware/requireRole.js";
import { getConfig } from "../../config/env.js";
import type { PublicUser, UserRow } from "../../types/db.js";

const router = express.Router();

const SALT_ROUNDS = 10;

const PUBLIC_USER_COLUMNS =
  "id, company_id, firstname, surname, email, phonenumber, device_id, role";

interface RegisterBody {
  company_id?: number;
  firstname?: string;
  surname?: string;
  password?: string;
  email?: string;
  phonenumber?: number;
  device_id?: string;
}

interface LoginBody {
  email?: string;
  password?: string;
}

router.get("/", verifyJWT, requireRole("admin"), async (req, res, next) => {
  try {
    const caller = await req.pool.query<Pick<UserRow, "company_id">>(
      "SELECT company_id FROM users WHERE email = $1",
      [req.user?.email],
    );

    const callerRow = caller.rows[0];

    if (!callerRow) {
      res.status(403).json({ error: "Insufficient permissions." });
      return;
    }

    const companyId = callerRow.company_id;

    const result = await req.pool.query<PublicUser>(
      `SELECT ${PUBLIC_USER_COLUMNS} FROM users WHERE company_id IS NOT DISTINCT FROM $1`,
      [companyId],
    );

    res.status(200).json(result.rows);
  } catch (err) {
    next(err);
  }
});

router.post<Record<string, string>, unknown, RegisterBody>(
  "/register",
  async (req, res, next) => {
    const {
      company_id,
      firstname,
      surname,
      password,
      email,
      phonenumber,
      device_id,
    } = req.body;

    try {
      if (!email || !password) {
        res.status(400).json({ error: "email and password are required." });
        return;
      }

      const password_hash = await bcrypt.hash(password, SALT_ROUNDS);

      await req.pool.query(
        `INSERT INTO users (company_id, firstname, surname, password_hash, email, phonenumber, device_id, role)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'user')`,
        [
          company_id,
          firstname,
          surname,
          password_hash,
          email,
          phonenumber,
          device_id,
        ],
      );

      res.status(201).json({ message: `User registered: ${email}` });
    } catch (err) {
      next(err);
    }
  },
);

router.post<Record<string, string>, unknown, LoginBody>(
  "/login",
  async (req, res, next) => {
    const { email, password } = req.body;

    try {
      if (!email || !password) {
        res.status(400).json({ error: "email and password are required." });
        return;
      }

      const result = await req.pool.query<UserRow>(
        "SELECT * FROM users WHERE email = $1",
        [email],
      );

      const user = result.rows[0];

      if (!user || !user.password_hash) {
        res.status(401).json({ error: "Wrong email or password." });
        return;
      }

      const match = await bcrypt.compare(password, user.password_hash);

      if (!match) {
        res.status(401).json({ error: "Wrong email or password." });
        return;
      }

      const { jwtSecret, jwtExpiresIn } = getConfig();

      const token = jwt.sign(
        { email, device_id: user.device_id, role: user.role ?? "user" },
        jwtSecret,
        { expiresIn: jwtExpiresIn as jwt.SignOptions["expiresIn"] },
      );

      res.json({
        message: "Login successful!",
        token,
        device_id: user.device_id,
      });
    } catch (err) {
      next(err);
    }
  },
);

router.get("/protected", verifyJWT, (req, res) => {
  res.status(200).json({ user: req.user });
});

export default router;
