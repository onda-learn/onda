import { addMember, removeMember } from '@/features/courses/services/course-members'
import { memberFromRequest } from '@/server/api/member-from-request'
import { readBody } from '@/server/api/read-body'
import { answer } from '@/server/api/respond'
import { z } from 'zod'

type Context = { params: Promise<{ id: string; memberId: string }> }

export async function PUT(request: Request, { params }: Context) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    const body = await readBody(request, z.strictObject({}))
    if (!body.success) return body
    const { id, memberId } = await params
    return addMember(member.data.client, member.data.memberId, id, memberId)
  })
}

export async function DELETE(request: Request, { params }: Context) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    const { id, memberId } = await params
    return removeMember(member.data.client, member.data.memberId, id, memberId)
  })
}
