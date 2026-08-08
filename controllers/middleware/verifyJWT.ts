import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { getConfig } from "../../config/env.js";
import type { AuthPayload } from "../../types/http.js";

function verifyJWT(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    res.status(401).json({ error: "JWT token is missing." });
    return;
  }

  const token = authHeader.split(" ")[1];

  if (!token) {
    res.status(401).json({ error: "JWT token is missing." });
    return;
  }

  jwt.verify(token, getConfig().jwtSecret, (error, payload) => {
    if (error || !payload || typeof payload === "string") {
      res.status(403).json({ error: "JWT token is invalid or has expired." });
      return;
    }

    req.user = payload as AuthPayload;
    next();
  });
}

export default verifyJWT;
