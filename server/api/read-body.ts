import type { z } from 'zod'
import { fail, ok, type Issue, type Result } from '@/server/result'

const LIMIT = 4 * 1024 * 1024

const refuse = (message: string) => fail('invalid', [{ field: 'body', message }])

// Counted while reading, because a caller may send no length or a false one. Null past the limit.
export async function readBytes(request: Request, limit: number): Promise<Buffer | null> {
  if (!request.body) return Buffer.alloc(0)
  const chunks: Uint8Array[] = []
  let size = 0
  const reader = request.body.getReader()
  for (let read = await reader.read(); !read.done && size <= limit; read = await reader.read()) {
    size += read.value.byteLength
    chunks.push(read.value)
  }
  if (size > limit) {
    await reader.cancel()
    return null
  }
  return Buffer.concat(chunks)
}

export const issuesOf = (error: z.ZodError): Issue[] =>
  error.issues.flatMap((issue) =>
    issue.code === 'unrecognized_keys'
      ? issue.keys.map((key) => ({ field: [...issue.path, key].join('.'), message: 'Unknown field' }))
      : [{ field: issue.path.join('.') || 'body', message: issue.message }],
  )

// Pass a strict schema, so an unknown field is refused and not dropped.
export async function readBody<T>(request: Request, schema: z.ZodType<T>): Promise<Result<T>> {
  const bytes = await readBytes(request, LIMIT)
  if (bytes === null) return refuse('The body is larger than 4 MB')
  const text = bytes.toString('utf8')
  let json: unknown
  try {
    json = JSON.parse(text || '{}')
  } catch {
    return refuse('The body is not JSON')
  }
  const parsed = schema.safeParse(json)
  return parsed.success ? ok(parsed.data) : fail('invalid', issuesOf(parsed.error))
}
