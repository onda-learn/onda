import { describeSession, memberFromRequest } from '@/server/api/member-from-request'
import { answer } from '@/server/api/respond'

export async function GET(request: Request) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    return member.success ? describeSession(member.data) : member
  })
}
