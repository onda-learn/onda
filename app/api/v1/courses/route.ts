import { createCourse, createCourseSchema, pageCourses } from '@/features/courses/services/member-courses'
import { parseListQuery } from '@/server/api/list-query'
import { memberFromRequest } from '@/server/api/member-from-request'
import { readBody } from '@/server/api/read-body'
import { answer } from '@/server/api/respond'

export async function GET(request: Request) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    const query = parseListQuery(request)
    return query.success ? pageCourses(member.data.client, member.data.memberId, query.data) : query
  })
}

export async function POST(request: Request) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    const body = await readBody(request, createCourseSchema)
    return body.success ? createCourse(member.data.client, member.data.memberId, body.data) : body
  })
}
