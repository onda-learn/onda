import { z } from 'zod'
import { readBody } from '@/server/api/read-body'
import { answer } from '@/server/api/respond'
import { startPairing } from '@/server/privileged/agent-pairing-server'

// No invisible or blank character, such as a bidi override, may disguise the name the member reads.
const schema = z.strictObject({
  device: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[^\p{C}\p{Default_Ignorable_Code_Point}\u2800]*$/u, 'Control and invisible characters are not allowed')
    .optional(),
})

export async function POST(request: Request) {
  return answer(async () => {
    const body = await readBody(request, schema)
    if (!body.success) return body
    // The last entry is trustworthy only behind a proxy that writes it, which the installation page requires.
    return startPairing(request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? '', body.data.device)
  })
}
