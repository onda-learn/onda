import type postgres from 'postgres'

export type Db = postgres.TransactionSql

// Runs `fn` as the member (ADR-0004 decision 7): the transaction takes the `authenticated` role and the JWT claim
// that auth.uid() reads, so RLS filters every row. `set_config(..., true)` lasts for this transaction alone, so
// neither setting reaches the next user of the pooled connection, on commit or on rollback. A read tool also gets
// a read-only transaction, and no statement runs longer than five seconds.
export function asMember<T>(
  sql: postgres.Sql,
  memberId: string,
  readOnly: boolean,
  fn: (tx: Db) => Promise<T>,
): Promise<T> {
  return sql.begin(readOnly ? 'read only' : 'read write', async (tx) => {
    await tx`select
      set_config('role', 'authenticated', true),
      set_config('request.jwt.claims', ${JSON.stringify({ sub: memberId, role: 'authenticated' })}, true),
      set_config('statement_timeout', '5000', true)`
    return fn(tx)
  }) as Promise<T>
}
