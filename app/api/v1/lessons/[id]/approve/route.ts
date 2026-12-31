import { approvalSchema, approveReview } from '@/features/lessons/services/lesson-decisions'
import { memberFromRequest } from '@/server/api/member-from-request'
import { readBody } from '@/server/api/read-body'
import { answer } from '@/server/api/respond'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    const body = await readBody(request, approvalSchema)
    if (!body.success) return body
    return approveReview(member.data.client, member.data.memberId, (await params).id, body.data.version)
  })
}
