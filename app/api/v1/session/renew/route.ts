import { z } from 'zod'
import { readBody } from '@/server/api/read-body'
import { answer } from '@/server/api/respond'
import { renewSession } from '@/server/privileged/agent-pairing-server'

const schema = z.strictObject({ refreshToken: z.string().min(1).max(500) })

export async function POST(request: Request) {
  return answer(async () => {
    const body = await readBody(request, schema)
    return body.success ? renewSession(body.data.refreshToken) : body
  })
}
