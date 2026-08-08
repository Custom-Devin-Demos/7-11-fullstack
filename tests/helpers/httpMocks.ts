import type { Request, Response } from "express";
import type { ParamsDictionary } from "express-serve-static-core";
import type { Pool } from "pg";

export interface MockResponse {
  res: Response;
  statusCode: number | undefined;
  body: unknown;
}

/** Minimal `Response` double capturing the status/body a middleware sends. */
export function mockResponse(): MockResponse {
  const captured: MockResponse = {
    res: undefined as unknown as Response,
    statusCode: undefined,
    body: undefined,
  };

  const res = {
    status(code: number) {
      captured.statusCode = code;
      return res;
    },
    json(payload: unknown) {
      captured.body = payload;
      return res;
    },
  };

  captured.res = res as unknown as Response;
  return captured;
}

export interface MockRequestInit {
  method?: string;
  originalUrl?: string;
  headers?: Record<string, string>;
  params?: Record<string, string>;
  body?: unknown;
  pool?: Pool;
}

export function mockRequest<
  P = ParamsDictionary,
  ResBody = unknown,
  ReqBody = unknown,
>(init: MockRequestInit = {}): Request<P, ResBody, ReqBody> {
  return {
    method: init.method ?? "GET",
    originalUrl: init.originalUrl ?? "/",
    headers: init.headers ?? {},
    params: init.params ?? {},
    body: init.body ?? {},
    pool: init.pool,
  } as unknown as Request<P, ResBody, ReqBody>;
}
