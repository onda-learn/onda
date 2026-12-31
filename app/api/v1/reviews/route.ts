import { listReviews } from '@/features/lessons/services/lesson-decisions'
import { memberFromRequest } from '@/server/api/member-from-request'
import { answer } from '@/server/api/respond'

export async function GET(request: Request) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    return member.success ? listReviews(member.data.client, member.data.memberId) : member
  })
}
