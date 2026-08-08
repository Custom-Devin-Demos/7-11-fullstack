/**
 * Resolution of the database the test suite is allowed to write to.
 *
 * The suite never touches the database named in `CONNECTION_STRING`: unless
 * `TEST_CONNECTION_STRING` is provided explicitly, the database name is
 * suffixed with `_test` and that database is created on demand.
 */

const TEST_SUFFIX = "_test";

function databaseName(url: URL): string {
  return decodeURIComponent(url.pathname.replace(/^\//, ""));
}

export function resolveTestDatabaseUrl(): string {
  const explicit = process.env.TEST_CONNECTION_STRING;
  if (explicit) {
    return explicit;
  }

  const base = process.env.CONNECTION_STRING;
  if (!base) {
    throw new Error(
      "Set CONNECTION_STRING (or TEST_CONNECTION_STRING) before running the tests.",
    );
  }

  const url = new URL(base);
  const name = databaseName(url);
  if (!name) {
    throw new Error(`CONNECTION_STRING has no database name: ${base}`);
  }
  if (!name.endsWith(TEST_SUFFIX)) {
    url.pathname = `/${encodeURIComponent(name + TEST_SUFFIX)}`;
  }
  return url.toString();
}

/** Connection string for the same server, pointing at the `postgres` database. */
export function adminConnectionUrl(testUrl: string): string {
  const url = new URL(testUrl);
  url.pathname = "/postgres";
  return url.toString();
}

export function testDatabaseName(testUrl: string): string {
  return databaseName(new URL(testUrl));
}
