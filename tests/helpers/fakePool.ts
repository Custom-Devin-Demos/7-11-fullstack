import type { Pool, QueryResult, QueryResultRow } from "pg";

export interface QueryCall {
  sql: string;
  params: unknown[];
}

export interface FakePool {
  pool: Pool;
  calls: QueryCall[];
}

/**
 * A `Pool` stand-in for unit tests: it records the SQL it is asked to run and
 * answers with rows produced by `handler`.
 */
export function fakePool(
  handler: (call: QueryCall) => QueryResultRow[] | Error,
): FakePool {
  const calls: QueryCall[] = [];

  const query = (
    sql: string,
    params: unknown[] = [],
  ): Promise<QueryResult<QueryResultRow>> => {
    const call: QueryCall = { sql, params };
    calls.push(call);

    const outcome = handler(call);
    if (outcome instanceof Error) {
      return Promise.reject(outcome);
    }

    return Promise.resolve({
      rows: outcome,
      rowCount: outcome.length,
      command: "SELECT",
      oid: 0,
      fields: [],
    });
  };

  return { pool: { query } as unknown as Pool, calls };
}
