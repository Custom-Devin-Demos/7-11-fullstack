import dotenv from "dotenv";

dotenv.config();

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export interface AppConfig {
  port: number;
  connectionString: string;
  jwtSecret: string;
  jwtExpiresIn: string;
}

let cached: AppConfig | undefined;

export function getConfig(): AppConfig {
  if (!cached) {
    cached = {
      port: Number(process.env.PORT ?? 8000),
      connectionString: required("CONNECTION_STRING"),
      jwtSecret: required("JWT_SECRET"),
      jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "1h",
    };
  }
  return cached;
}
