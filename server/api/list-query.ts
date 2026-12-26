import { z } from 'zod'
import { fail, ok, type Result } from '@/server/result'

export const PAGE_SIZE = 100

// The last item of the page before. Both values go into a database filter, so their form is checked.
const cursorSchema = z.tuple([z.iso.datetime({ offset: true }), z.uuid()])
export type Cursor = z.infer<typeof cursorSchema>
export type ListQuery = { search?: string; after?: Cursor }

export const encodeCursor = (cursor: Cursor) => Buffer.from(JSON.stringify(cursor)).toString('base64url')

export function parseListQuery(request: Request): Result<ListQuery> {
  const params = new URL(request.url).searchParams
  const search = params.get('search')?.trim()
  const cursor = params.get('cursor')
  if (!cursor) return ok(search ? { search } : {})
  let value: unknown
  try {
    value = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'))
  } catch {
    value = null
  }
  const after = cursorSchema.safeParse(value)
  if (!after.success)
    return fail('invalid', [{ field: 'cursor', message: 'Use the next value of the page before, as it is' }])
  return ok({ ...(search ? { search } : {}), after: after.data })
}
