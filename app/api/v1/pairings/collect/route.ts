import { z } from 'zod'
import { readBody } from '@/server/api/read-body'
import { answer } from '@/server/api/respond'
import { collectPairing } from '@/server/privileged/agent-pairing-server'

const schema = z.strictObject({ secret: z.string().min(1).max(200) })

export async function POST(request: Request) {
  return answer(async () => {
    const body = await readBody(request, schema)
    return body.success ? collectPairing(body.data.secret) : body
  })
}
