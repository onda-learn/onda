import { candidateSearchSchema, findCandidates } from '@/features/courses/services/course-members'
import { memberFromRequest } from '@/server/api/member-from-request'
import { readBody } from '@/server/api/read-body'
import { answer } from '@/server/api/respond'

// A read sent as a POST, so that no name or email lands in an access log.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    const body = await readBody(request, candidateSearchSchema)
    if (!body.success) return body
    return findCandidates(member.data.client, member.data.memberId, (await params).id, body.data)
  })
}
