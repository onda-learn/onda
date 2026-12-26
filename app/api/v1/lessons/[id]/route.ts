import { deleteLesson, readLesson, saveLesson } from '@/features/lessons/services/lesson-document'
import { memberFromRequest } from '@/server/api/member-from-request'
import { readBody } from '@/server/api/read-body'
import { answer } from '@/server/api/respond'
import { saveLessonSchema } from '@/server/lessons/lesson-document'
import { ownFiles } from '@/server/privileged/member-files-server'
import { imageFactsOfContents } from '@/server/privileged/slide-images-server'

type Context = { params: Promise<{ id: string }> }

export async function GET(request: Request, { params }: Context) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    return readLesson(member.data.client, member.data.memberId, (await params).id, imageFactsOfContents)
  })
}

export async function PUT(request: Request, { params }: Context) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    const body = await readBody(request, saveLessonSchema)
    if (!body.success) return body
    const reads = { imageFacts: imageFactsOfContents, ownFiles }
    return saveLesson(member.data.client, member.data.memberId, (await params).id, body.data, reads)
  })
}

export async function DELETE(request: Request, { params }: Context) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    return deleteLesson(member.data.client, member.data.memberId, (await params).id)
  })
}
