import type { Request, Response, NextFunction, RequestHandler } from "express";
import { HttpError } from "../../types/http.js";

export const ADMIN_ROLE = "admin";

/**
 * Restricts a route to callers whose JWT `role` claim is one of `roles`.
 * Must be composed after `verifyJWT`.
 */
export function requireRole(...roles: string[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = req.user;

    if (!user) {
      next(new HttpError(401, "JWT token is missing."));
      return;
    }

    const role = user.role ?? "user";

    if (!roles.includes(role)) {
      next(
        new HttpError(
          403,
          `Role '${role}' is not allowed to perform this operation.`,
        ),
      );
      return;
    }

    next();
  };
}

export const requireAdmin = requireRole(ADMIN_ROLE);

export default requireRole;
