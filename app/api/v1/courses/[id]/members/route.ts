import { pageMembers } from '@/features/courses/services/course-members'
import { parseListQuery } from '@/server/api/list-query'
import { memberFromRequest } from '@/server/api/member-from-request'
import { answer } from '@/server/api/respond'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    const query = parseListQuery(request)
    if (!query.success) return query
    return pageMembers(member.data.client, member.data.memberId, (await params).id, query.data)
  })
}
