import { z } from 'zod'
import { readBody } from '@/server/api/read-body'
import { answer } from '@/server/api/respond'
import { startPairing } from '@/server/privileged/agent-pairing-server'

const schema = z.strictObject({})

export async function POST(request: Request) {
  return answer(async () => {
    const body = await readBody(request, schema)
    if (!body.success) return body
    // The nearest proxy writes the last entry, so a caller cannot choose it. Without one, all callers share a count.
    return startPairing(request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? '')
  })
}
