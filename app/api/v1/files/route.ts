import { z } from 'zod'
import { memberFromRequest } from '@/server/api/member-from-request'
import { readBody } from '@/server/api/read-body'
import { answer } from '@/server/api/respond'
import { uploadPurposes } from '@/server/privileged/member-files'
import { requestUpload } from '@/server/privileged/member-files-server'

const schema = z.strictObject({
  purpose: z.enum(uploadPurposes),
  filename: z.string().trim().min(1).max(255),
  mediaType: z.string(),
  sizeBytes: z.number(),
})

export async function POST(request: Request) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    const body = await readBody(request, schema)
    return body.success ? requestUpload(member.data.client, member.data.memberId, body.data) : body
  })
}
