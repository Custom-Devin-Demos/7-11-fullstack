import type { Request, Response, NextFunction } from "express";

export interface AuthPayload {
  email: string;
  device_id: string | null;
  role?: string;
}

export type AsyncHandler<
  P = Record<string, string>,
  ResBody = unknown,
  ReqBody = unknown,
> = (
  req: Request<P, ResBody, ReqBody>,
  res: Response<ResBody>,
  next: NextFunction,
) => Promise<void>;

export interface DeviceIdParam extends Record<string, string> {
  id: string;
}

export interface MessageResponse {
  message: string;
}

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}
