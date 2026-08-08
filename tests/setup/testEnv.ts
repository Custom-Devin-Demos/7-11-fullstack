import { resolveTestDatabaseUrl } from "./testDatabase.js";

/**
 * Runs in every worker before the test file (and therefore before
 * `config/env.ts` caches its configuration) so that the application code under
 * test connects to the test database only.
 */
const testUrl = resolveTestDatabaseUrl();

process.env.NODE_ENV = "test";
process.env.CONNECTION_STRING = testUrl;
process.env.DATABASE_URL = testUrl;
process.env.JWT_SECRET ??= "test-jwt-secret";
process.env.JWT_EXPIRES_IN ??= "1h";
