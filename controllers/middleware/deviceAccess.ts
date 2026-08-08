import type { Request, Response, NextFunction } from "express";
import { ADMIN_ROLE } from "./requireRole.js";
import { HttpError } from "../../types/http.js";

function targetDeviceId(req: Request): string | undefined {
  const fromParams = req.params.id;
  if (typeof fromParams === "string" && fromParams.length > 0) {
    return fromParams;
  }

  const body: unknown = req.body;
  if (body !== null && typeof body === "object" && "device_id" in body) {
    const fromBody = (body as { device_id?: unknown }).device_id;
    if (typeof fromBody === "string" && fromBody.length > 0) {
      return fromBody;
    }
  }

  return undefined;
}

/**
 * Ensures a caller only reads or writes data for the device bound to their own
 * user record. Admins are allowed access to every device. The target device is
 * taken from `:id` in the path, falling back to `device_id` in the body.
 * Must be composed after `verifyJWT`.
 */
function deviceAccessMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const user = req.user;

  if (!user) {
    next(new HttpError(401, "JWT token is missing."));
    return;
  }

  if ((user.role ?? "user") === ADMIN_ROLE) {
    next();
    return;
  }

  const deviceId = targetDeviceId(req);

  if (!deviceId) {
    next(new HttpError(400, "device_id is required."));
    return;
  }

  if (user.device_id !== deviceId) {
    next(
      new HttpError(403, `Access to device '${deviceId}' is not permitted.`),
    );
    return;
  }

  next();
}

export default deviceAccessMiddleware;
