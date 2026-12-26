import { listOpenings } from '@/features/courses/services/admin-courses'
import { memberFromRequest } from '@/server/api/member-from-request'
import { answer } from '@/server/api/respond'

export async function GET(request: Request) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    return member.success ? listOpenings(member.data.client, member.data.memberId) : member
  })
}
