// One request returns at most 1,000 rows (`max_rows`), so a long list is read in pages. Order the query by a unique key.
const PAGE = 1000

type DbError = { code?: string; message: string }
export type Page<T> = { rows: T[]; error: null } | { rows: null; error: DbError }

export async function readAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: DbError | null }>,
): Promise<Page<T>> {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1)
    if (error) return { rows: null, error }
    rows.push(...data!)
    if (data!.length < PAGE) return { rows, error: null }
  }
}
