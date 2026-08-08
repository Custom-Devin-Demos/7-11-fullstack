import fs from "fs";
import type { Request, Response, NextFunction } from "express";

const errorLogStream = fs.createWriteStream("error.log", { flags: "a" });

interface StatusError extends Error {
  status?: number;
}

const errorHandler = (
  err: StatusError,
  req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  const status = err.status ?? 500;

  errorLogStream.write(
    JSON.stringify({
      timeStamp: new Date().toISOString(),
      method: req.method,
      url: req.originalUrl,
      message: err.message,
      status,
    }) + "\n",
  );

  if (status >= 400 && status < 500) {
    res.status(status).json({ error: err.message });
    return;
  }

  res.status(status).json({
    message: "an internal server error",
    details: "please try again later",
  });
};

export default errorHandler;
