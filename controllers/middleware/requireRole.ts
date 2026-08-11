import type { Request, Response, NextFunction } from "express";

function requireRole(...roles: string[]) {
  return function roleGuard(
    req: Request,
    res: Response,
    next: NextFunction,
  ): void {
    const role = req.user?.role;

    if (!role || !roles.includes(role)) {
      res.status(403).json({ error: "Insufficient permissions." });
      return;
    }

    next();
  };
}

export default requireRole;
