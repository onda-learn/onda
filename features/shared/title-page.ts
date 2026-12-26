import { filterByTitle } from '@/features/shared/filter-by-title'
import { encodeCursor, PAGE_SIZE, type Cursor, type ListQuery } from '@/server/api/list-query'
import { ok, type Result } from '@/server/result'

export type Titled = { id: string; title: string; created_at: string }

// The most rows one read returns.
const BATCH = 1000

/**
 * One page of a list for a member's tool. `read` returns at most `limit` rows after the cursor, newest first and then
 * by id. The search ignores accents, as on the screens.
 */
// ponytail: a search reads every title the member can see; an accent-free column with an index if a list ever gets long.
export async function titlePage<T extends Titled>(
  read: (after: Cursor | undefined, limit: number) => Promise<Result<T[]>>,
  { search = '', after }: ListQuery,
): Promise<Result<{ items: T[]; next: string | null }>> {
  const limit = search ? BATCH : PAGE_SIZE + 1
  const found: T[] = []
  for (;;) {
    // react-doctor-disable-next-line react-doctor/async-await-in-loop -- each read starts after the last row of the one before
    const rows = await read(after, limit)
    if (!rows.success) return rows
    found.push(...filterByTitle(rows.data, search))
    const last = rows.data.at(-1)
    if (found.length > PAGE_SIZE || !last || rows.data.length < limit) break
    after = [last.created_at, last.id]
  }
  const items = found.slice(0, PAGE_SIZE)
  const end = items.at(-1)
  return ok({ items, next: found.length > PAGE_SIZE && end ? encodeCursor([end.created_at, end.id]) : null })
}
