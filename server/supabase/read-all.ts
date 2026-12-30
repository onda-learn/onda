// One request returns at most 1,000 rows (`max_rows`), so a long list is read in pages. Order the query by a unique key.
const PAGE = 1000

type DbError = { code?: string; message: string }
export type Page<T> = { rows: T[]; error: null } | { rows: null; error: DbError }
type Read<T> = PromiseLike<{ data: T[] | null; error: DbError | null }>

export async function readAll<T>(page: (from: number, to: number) => Read<T>): Promise<Page<T>> {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1)
    if (error) return { rows: null, error }
    rows.push(...data!)
    if (data!.length < PAGE) return { rows, error: null }
  }
}

// `.in()` puts the ids in the URL, and a few hundred of them make it too long. Rows keep their order within a chunk only.
const IDS = 150

export async function readByIds<T>(
  ids: string[],
  page: (chunk: string[], from: number, to: number) => Read<T>,
): Promise<Page<T>> {
  const chunks = Array.from({ length: Math.ceil(ids.length / IDS) }, (_, i) => ids.slice(i * IDS, (i + 1) * IDS))
  const reads = await Promise.all(chunks.map((chunk) => readAll((from, to) => page(chunk, from, to))))
  const rows: T[] = []
  for (const read of reads) {
    if (read.error) return read
    rows.push(...read.rows)
  }
  return { rows, error: null }
}
