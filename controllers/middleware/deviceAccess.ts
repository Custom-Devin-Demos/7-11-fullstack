import type { Request, Response, NextFunction } from "express";

const ADMIN_ROLE = "admin";

export function isAdmin(req: Request): boolean {
  return req.user?.role === ADMIN_ROLE;
}

export function canAccessDevice(req: Request, deviceId: string): boolean {
  if (isAdmin(req)) {
    return true;
  }

  const ownDeviceId = req.user?.device_id;

  return Boolean(ownDeviceId) && ownDeviceId === deviceId;
}

export function authorizeDeviceParam(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    res.status(401).json({ error: "Authentication is required." });
    return;
  }

  const deviceId = req.params.id;

  if (typeof deviceId !== "string" || !canAccessDevice(req, deviceId)) {
    res.status(403).json({ error: "Not authorized for this device." });
    return;
  }

  next();
}

export default authorizeDeviceParam;
