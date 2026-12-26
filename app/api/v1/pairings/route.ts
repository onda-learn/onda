import { z } from 'zod'
import { readBody } from '@/server/api/read-body'
import { answer } from '@/server/api/respond'
import { startPairing } from '@/server/privileged/agent-pairing-server'

const schema = z.strictObject({})

export async function POST(request: Request) {
  return answer(async () => {
    const body = await readBody(request, schema)
    if (!body.success) return body
    // The last entry is trustworthy only behind a proxy that writes it, which the installation page requires.
    return startPairing(request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? '')
  })
}
