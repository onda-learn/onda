import { describe, expect, it, vi } from 'vitest'
import { readByIds } from '../read-all'

const ids = Array.from({ length: 401 }, (_, i) => `id-${i}`)

describe('readByIds', () => {
  it('reads the ids in chunks of 150 and returns all rows in chunk order', async () => {
    const page = vi.fn<(chunk: string[], from: number, to: number) => Promise<{ data: string[]; error: null }>>(
      async (chunk) => ({ data: chunk, error: null }),
    )
    expect(await readByIds(ids, page)).toEqual({ rows: ids, error: null })
    expect(page.mock.calls.map(([chunk, from, to]) => [chunk.length, from, to])).toEqual([
      [150, 0, 999],
      [150, 0, 999],
      [101, 0, 999],
    ])
  })

  it('returns the error of a failed chunk', async () => {
    const error = { code: 'X', message: 'broken' }
    const read = await readByIds(ids, async (chunk) =>
      chunk[0] === 'id-150' ? { data: null, error } : { data: chunk, error: null },
    )
    expect(read).toEqual({ rows: null, error })
  })

  it('makes no request for no ids', async () => {
    const page = vi.fn(async () => ({ data: [], error: null }))
    expect(await readByIds([], page)).toEqual({ rows: [], error: null })
    expect(page).not.toHaveBeenCalled()
  })
})
