import { z } from 'zod'
import { createLesson } from '@/features/lessons/services/lesson-document'
import { pageMyLessons } from '@/features/lessons/services/member-lessons'
import { parseListQuery } from '@/server/api/list-query'
import { memberFromRequest } from '@/server/api/member-from-request'
import { readBody } from '@/server/api/read-body'
import { answer } from '@/server/api/respond'
import { basicsSchema } from '@/server/lessons/save-draft'
import { imageFactsOfContents } from '@/server/privileged/slide-images-server'

const createSchema = z.strictObject({ id: z.uuid(), language: basicsSchema.shape.contentLanguage })

export async function GET(request: Request) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    const query = parseListQuery(request)
    return query.success ? pageMyLessons(member.data.client, member.data.memberId, query.data) : query
  })
}

export async function POST(request: Request) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    const body = await readBody(request, createSchema)
    return body.success ? createLesson(member.data.client, member.data.memberId, body.data, imageFactsOfContents) : body
  })
}
