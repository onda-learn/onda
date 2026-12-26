import { describe, expect, it, vi } from 'vitest'
import { titlePage, type Titled } from '@/features/shared/title-page'
import { parseListQuery, type Cursor } from '@/server/api/list-query'
import { ok, type Result } from '@/server/result'

// 250 rows, newest first. Every tenth has an accent.
const rows: Titled[] = Array.from({ length: 250 }, (_, i) => ({
  id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
  title: i % 10 === 0 ? `Câu hỏi ${i}` : `Lesson ${i}`,
  created_at: new Date(Date.UTC(2026, 0, 1) - i * 1000).toISOString(),
}))
const read = vi.fn(async (after: Cursor | undefined, limit: number): Promise<Result<Titled[]>> => {
  const from = after ? rows.findIndex((r) => r.id === after[1]) + 1 : 0
  return ok(rows.slice(from, from + limit))
})
const all = async (search?: string) => {
  const found: string[] = []
  let cursor: string | null = null
  do {
    const query = parseListQuery(
      new Request(`http://onda.test/?${new URLSearchParams({ ...(search && { search }), ...(cursor && { cursor }) })}`),
    )
    if (!query.success) throw new Error(query.error)
    const page = await titlePage(read, query.data)
    if (!page.success) throw new Error(page.error)
    expect(page.data.items.length).toBeLessThanOrEqual(100)
    found.push(...page.data.items.map((i) => i.id))
    cursor = page.data.next
  } while (cursor)
  return found
}

describe('a page of titled rows', () => {
  it('walks every row once, in order', async () => {
    expect(await all()).toEqual(rows.map((r) => r.id))
  })

  it('finds a title without its accents, past the first page', async () => {
    expect(await all('cau hoi')).toEqual(rows.filter((_, i) => i % 10 === 0).map((r) => r.id))
    expect(await all('Lesson')).toHaveLength(225)
    expect(await all('nothing')).toEqual([])
  })

  it('passes a failed read on', async () => {
    expect(await titlePage(async () => ({ success: false, error: 'unavailable' }), {})).toEqual({
      success: false,
      error: 'unavailable',
    })
  })
})
