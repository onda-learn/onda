import { arrangeCourse, arrangementSchema } from '@/features/courses/services/member-courses'
import { memberFromRequest } from '@/server/api/member-from-request'
import { readBody } from '@/server/api/read-body'
import { answer } from '@/server/api/respond'

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    const body = await readBody(request, arrangementSchema)
    if (!body.success) return body
    return arrangeCourse(member.data.client, member.data.memberId, (await params).id, body.data)
  })
}
