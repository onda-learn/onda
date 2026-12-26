import { z } from 'zod'
import { memberFromRequest } from '@/server/api/member-from-request'
import { readBody } from '@/server/api/read-body'
import { answer } from '@/server/api/respond'
import { verifyUpload } from '@/server/privileged/member-files-server'

const schema = z.strictObject({})

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    const body = await readBody(request, schema)
    return body.success ? verifyUpload(member.data.client, member.data.memberId, (await params).id) : body
  })
}
