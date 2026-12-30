import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { readBody } from '@/server/api/read-body'
import { respond } from '@/server/api/respond'
import { fail, ok } from '@/server/result'

const schema = z.strictObject({ secret: z.string(), more: z.strictObject({ n: z.number() }).optional() })
const post = (body?: BodyInit) => new Request('http://onda.test', { method: 'POST', body })

describe('readBody', () => {
  it('returns the parsed body and takes an empty one as an empty object', async () => {
    expect(await readBody(post('{"secret":"a"}'), schema)).toEqual({ success: true, data: { secret: 'a' } })
    expect(await readBody(post(), z.strictObject({}))).toEqual({ success: true, data: {} })
  })

  it('names every failing field, and an unknown key as the field', async () => {
    const result = await readBody(post('{"secret":1,"extra":true,"more":{"n":"x","odd":1}}'), schema)
    expect(result).toMatchObject({ success: false, error: 'invalid' })
    const fields = result.success ? [] : result.issues!.map((issue) => issue.field)
    expect(fields.sort()).toEqual(['extra', 'more.n', 'more.odd', 'secret'])
  })

  it('refuses text that is not JSON and a body over 4 MB', async () => {
    for (const body of ['{', `{"secret":"${'a'.repeat(4 * 1024 * 1024)}"}`])
      expect(await readBody(post(body), schema)).toMatchObject({ error: 'invalid', issues: [{ field: 'body' }] })
  })
})

describe('respond', () => {
  it('maps each refusal to its status and never lets a response be stored', async () => {
    const statuses = {
      unauthenticated: 401,
      forbidden: 403,
      not_admin: 403,
      not_found: 404,
      conflict: 409,
      invalid: 422,
      daily_limit: 429,
      unavailable: 503,
      no_model: 503,
      unsupported_file: 415,
      file_too_large: 413,
      file_no_text: 422,
      file_unreadable: 422,
      text_too_long: 422,
    } as const
    for (const [error, status] of Object.entries(statuses)) {
      const response = respond(fail(error as keyof typeof statuses))
      expect([response.status, response.headers.get('Cache-Control')]).toEqual([status, 'no-store'])
      expect(await response.json()).toEqual({ success: false, error })
    }
    expect(respond(ok({ a: 1 })).status).toBe(200)
  })
})
