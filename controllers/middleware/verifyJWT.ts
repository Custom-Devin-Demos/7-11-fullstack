import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { getConfig } from "../../config/env.js";
import { HttpError } from "../../types/http.js";
import type { AuthPayload } from "../../types/http.js";

function toAuthPayload(payload: jwt.JwtPayload): AuthPayload | null {
  if (typeof payload.email !== "string") {
    return null;
  }
  return {
    email: payload.email,
    device_id: typeof payload.device_id === "string" ? payload.device_id : null,
    role: typeof payload.role === "string" ? payload.role : "user",
  };
}

function verifyJWT(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    next(new HttpError(401, "JWT token is missing."));
    return;
  }

  const [scheme, token] = authHeader.split(" ");

  if (scheme?.toLowerCase() !== "bearer" || !token) {
    next(new HttpError(401, "Authorization header is malformed."));
    return;
  }

  jwt.verify(token, getConfig().jwtSecret, (error, payload) => {
    if (error || !payload || typeof payload === "string") {
      next(new HttpError(401, "JWT token is invalid or has expired."));
      return;
    }

    const user = toAuthPayload(payload);

    if (!user) {
      next(new HttpError(401, "JWT token payload is invalid."));
      return;
    }

    req.user = user;
    next();
  });
}

export default verifyJWT;
