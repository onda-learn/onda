import { changeCourse, changeCourseSchema, deleteCourse, loadCourse } from '@/features/courses/services/member-courses'
import { memberFromRequest } from '@/server/api/member-from-request'
import { readBody } from '@/server/api/read-body'
import { answer } from '@/server/api/respond'
import { ownFiles } from '@/server/privileged/member-files-server'

type Context = { params: Promise<{ id: string }> }

export async function GET(request: Request, { params }: Context) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    return loadCourse(member.data.client, member.data.memberId, (await params).id)
  })
}

export async function PATCH(request: Request, { params }: Context) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    const body = await readBody(request, changeCourseSchema)
    if (!body.success) return body
    return changeCourse(member.data.client, member.data.memberId, (await params).id, body.data, ownFiles)
  })
}

export async function DELETE(request: Request, { params }: Context) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    return deleteCourse(member.data.client, member.data.memberId, (await params).id)
  })
}
