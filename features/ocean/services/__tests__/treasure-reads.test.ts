import { createClient } from '@supabase/supabase-js'
import { expect, it } from 'vitest'
import type { Database } from '@/server/supabase/database.types'
import { getTreasures } from '../treasure-reads'

it('includes the oldest chest beyond the first 1,000 results even when dates tie', async () => {
  const rows = Array.from({ length: 1001 }, (_, i) => ({
    id: String(i).padStart(4, '0'),
    created_at: '2026-12-25T00:00:00Z',
    item: i === 1000 ? 1 : null,
    course_id: null,
    title: null,
    opened_at: null,
  }))
  const client = createClient<Database>('http://localhost', 'test', {
    global: {
      fetch: async (input) => {
        const query = new URL(String(input)).searchParams
        const start = Number(query.get('offset'))
        return Response.json(rows.slice(start, start + 1000))
      },
    },
  })
  const result = await getTreasures(client)
  expect(result.success && result.data[1000]).toEqual({ ...rows[1000], item: 'pearl' })
})
