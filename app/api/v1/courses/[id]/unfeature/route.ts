import { z } from 'zod'
import { featureCourse } from '@/features/courses/services/admin-courses'
import { memberFromRequest } from '@/server/api/member-from-request'
import { readBody } from '@/server/api/read-body'
import { answer } from '@/server/api/respond'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    const body = await readBody(request, z.strictObject({}))
    if (!body.success) return body
    return featureCourse(member.data.client, member.data.memberId, (await params).id, false)
  })
}
