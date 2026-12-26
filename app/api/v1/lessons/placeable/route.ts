import { pagePlaceableLessons } from '@/features/lessons/services/placeable-lessons'
import { parseListQuery } from '@/server/api/list-query'
import { memberFromRequest } from '@/server/api/member-from-request'
import { answer } from '@/server/api/respond'

export async function GET(request: Request) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    const query = parseListQuery(request)
    return query.success ? pagePlaceableLessons(member.data.client, member.data.memberId, query.data) : query
  })
}
