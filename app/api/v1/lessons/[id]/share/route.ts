import { z } from 'zod'
import { shareOwnLesson } from '@/features/lessons/services/lesson-document'
import { memberFromRequest } from '@/server/api/member-from-request'
import { readBody } from '@/server/api/read-body'
import { answer } from '@/server/api/respond'
import { imageFactsOfContents } from '@/server/privileged/slide-images-server'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    const body = await readBody(request, z.strictObject({}))
    if (!body.success) return body
    return shareOwnLesson(member.data.client, member.data.memberId, (await params).id, imageFactsOfContents)
  })
}
