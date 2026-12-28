import { z } from 'zod'
import { setQuestionsShown } from '@/features/lessons/services/lesson-document'
import { memberFromRequest } from '@/server/api/member-from-request'
import { readBody } from '@/server/api/read-body'
import { answer } from '@/server/api/respond'
import { MAX_QUESTIONS_SHOWN } from '@/server/lessons/lesson-content'

const schema = z.strictObject({ questionsShown: z.number().int().min(1).max(MAX_QUESTIONS_SHOWN) })

type Context = { params: Promise<{ id: string }> }

export async function PUT(request: Request, { params }: Context) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    const body = await readBody(request, schema)
    if (!body.success) return body
    const { client, memberId } = member.data
    return setQuestionsShown(client, memberId, (await params).id, body.data.questionsShown)
  })
}
