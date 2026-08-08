import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { ZodError, ZodType } from "zod";

export type ValidationSource = "body" | "params" | "query";

export interface ValidationSchemas {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
}

export interface ValidationIssue {
  source: ValidationSource;
  field: string;
  message: string;
  code: string;
}

export interface ValidationErrorBody {
  error: "ValidationError";
  message: string;
  details: ValidationIssue[];
}

function toIssues(
  error: ZodError,
  source: ValidationSource,
): ValidationIssue[] {
  return error.issues.map((issue) => ({
    source,
    field: issue.path.map(String).join(".") || source,
    message: issue.message,
    code: issue.code,
  }));
}

/**
 * Parses the selected request parts with the given Zod schemas. On success the
 * request parts are replaced with the parsed (coerced, defaulted, unknown-key
 * stripped) values; on failure the request is rejected with a `400` and a
 * field-level `ValidationErrorBody`.
 */
export function validate(schemas: ValidationSchemas): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    const details: ValidationIssue[] = [];
    const parsed = new Map<ValidationSource, unknown>();

    for (const source of ["body", "params", "query"] as const) {
      const schema = schemas[source];
      if (!schema) {
        continue;
      }

      const result = schema.safeParse(req[source]);
      if (result.success) {
        parsed.set(source, result.data);
      } else {
        details.push(...toIssues(result.error, source));
      }
    }

    if (details.length > 0) {
      const body: ValidationErrorBody = {
        error: "ValidationError",
        message: "Request validation failed",
        details,
      };
      res.status(400).json(body);
      return;
    }

    if (parsed.has("body")) {
      req.body = parsed.get("body");
    }
    if (parsed.has("params")) {
      req.params = parsed.get("params") as Request["params"];
    }
    if (parsed.has("query")) {
      // req.query is a getter on the Express request prototype, so it has to be
      // shadowed with an own property rather than assigned.
      Object.defineProperty(req, "query", {
        value: parsed.get("query"),
        configurable: true,
        enumerable: true,
        writable: true,
      });
    }

    next();
  };
}

export default validate;
