import { beforeAll, describe, expect, it } from 'vitest'
import { sqlstates } from '@/server/sqlstates'
import {
  callers,
  draftLesson,
  insert,
  lessonTree,
  newCaptions,
  newFile,
  service,
  setMember,
  share,
  stored,
  update,
  type Callers,
} from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  c = await callers()
})

const rpc = async (who: Callers['member'], fn: string, args: Record<string, unknown>) => {
  const { data, error } = await who.client.rpc(fn, args)
  return { data, code: error?.code ?? null }
}

describe('share_lesson (E11-REQ-40, E11-REQ-45)', () => {
  it("moves the author's draft to shared and stamps the moment", async () => {
    const { lessonId } = await lessonTree({ authorId: c.member.id })
    expect(await rpc(c.member, 'share_lesson', { p_lesson: lessonId, p_version: 1 })).toEqual({
      data: 'shared',
      code: null,
    })
    const row = await stored('lessons', { id: lessonId })
    expect(row).toMatchObject({ status: 'shared', published_at: null, published_by: null, declined_at: null })
    expect(row?.shared_at).not.toBeNull()
  })

  it('publishes in the same step when the author is an admin', async () => {
    const { lessonId } = await lessonTree({ authorId: c.admin.id })
    expect(await rpc(c.admin, 'share_lesson', { p_lesson: lessonId, p_version: 1 })).toEqual({
      data: 'published',
      code: null,
    })
    expect(await stored('lessons', { id: lessonId })).toMatchObject({ status: 'published', published_by: c.admin.id })
  })

  it('refuses another member, an admin who is not the author, a lesson that is not a draft, and a deleted draft', async () => {
    const { lessonId } = await lessonTree({ authorId: c.member.id })
    expect((await rpc(c.other, 'share_lesson', { p_lesson: lessonId, p_version: 1 })).code).toBe(
      sqlstates.lessonMoveNotFound,
    )
    expect((await rpc(c.admin, 'share_lesson', { p_lesson: lessonId, p_version: 1 })).code).toBe(
      sqlstates.lessonMoveNotFound,
    )
    expect((await rpc(c.anon, 'share_lesson', { p_lesson: lessonId, p_version: 1 })).code).not.toBeNull()
    expect(await stored('lessons', { id: lessonId })).toMatchObject({ status: 'draft' })

    const again = await lessonTree({ authorId: c.member.id, shared: true })
    expect((await rpc(c.member, 'share_lesson', { p_lesson: again.lessonId, p_version: 1 })).code).toBe(
      sqlstates.lessonMoveNotFound,
    )
    const gone = await lessonTree({ authorId: c.member.id, deleted: true })
    expect((await rpc(c.member, 'share_lesson', { p_lesson: gone.lessonId, p_version: 1 })).code).toBe(
      sqlstates.lessonMoveNotFound,
    )
  })

  it('refuses a version that is not the stored one', async () => {
    const { lessonId } = await lessonTree({ authorId: c.member.id })
    await update('lessons', { id: lessonId }, { version: 2 })
    expect((await rpc(c.member, 'share_lesson', { p_lesson: lessonId, p_version: 1 })).code).toBe(
      sqlstates.lessonVersionStale,
    )
    expect(await stored('lessons', { id: lessonId })).toMatchObject({ status: 'draft' })
  })

  it('refuses a suspended and a removed member', async () => {
    for (const who of [c.suspended, c.removed]) {
      const id = await draftLesson({ created_by: who.id })
      expect((await rpc(who, 'share_lesson', { p_lesson: id, p_version: 1 })).code).toBe(sqlstates.lessonMoveForbidden)
    }
  })

  it("locks the lesson: the author's later save changes nothing (ADR-0035 confirmation)", async () => {
    const { lessonId } = await lessonTree({ authorId: c.member.id })
    await rpc(c.member, 'share_lesson', { p_lesson: lessonId, p_version: 1 })
    await c.member.client.from('lessons').update({ title: 'Changed', version: 2 }).eq('id', lessonId)
    expect(await stored('lessons', { id: lessonId })).toMatchObject({ title: 'Lesson', version: 1 })
  })
})

describe('approve_lesson (E11-REQ-52, E11-REQ-56)', () => {
  it('publishes a waiting lesson for an admin', async () => {
    const { lessonId } = await lessonTree({ authorId: c.member.id, shared: true })
    expect(await rpc(c.admin, 'approve_lesson', { p_lesson: lessonId, p_version: 1 })).toEqual({
      data: null,
      code: null,
    })
    expect(await stored('lessons', { id: lessonId })).toMatchObject({ status: 'published', published_by: c.admin.id })
  })

  it('refuses a member, the author, a suspended admin, and an admin whose right was revoked in the session', async () => {
    const { lessonId } = await lessonTree({ authorId: c.member.id, shared: true })
    expect((await rpc(c.member, 'approve_lesson', { p_lesson: lessonId, p_version: 1 })).code).toBe(
      sqlstates.lessonMoveForbidden,
    )
    expect((await rpc(c.other, 'approve_lesson', { p_lesson: lessonId, p_version: 1 })).code).toBe(
      sqlstates.lessonMoveForbidden,
    )
    expect((await rpc(c.suspended, 'approve_lesson', { p_lesson: lessonId, p_version: 1 })).code).toBe(
      sqlstates.lessonMoveForbidden,
    )

    const revoked = c.other
    await setMember(revoked.id, { is_admin: true })
    await setMember(revoked.id, { is_admin: false })
    expect((await rpc(revoked, 'approve_lesson', { p_lesson: lessonId, p_version: 1 })).code).toBe(
      sqlstates.lessonMoveForbidden,
    )
    expect(await stored('lessons', { id: lessonId })).toMatchObject({ status: 'shared' })
  })

  it('refuses a draft, a published lesson and a deleted one', async () => {
    const draft = await lessonTree({ authorId: c.member.id })
    const published = await lessonTree({ authorId: c.member.id, shared: true, publishedBy: c.admin.id })
    const gone = await lessonTree({ authorId: c.member.id, shared: true, deleted: true })
    for (const t of [draft, published, gone])
      expect((await rpc(c.admin, 'approve_lesson', { p_lesson: t.lessonId, p_version: 1 })).code).toBe(
        sqlstates.lessonMoveNotFound,
      )
  })
})

describe('decline_lesson (E11-REQ-53)', () => {
  it('needs a note of 1 to 500 characters, blank ones refused', async () => {
    const { lessonId } = await lessonTree({ authorId: c.member.id, shared: true })
    for (const note of ['', '   ', 'x'.repeat(501), null]) {
      expect((await rpc(c.admin, 'decline_lesson', { p_lesson: lessonId, p_version: 1, p_note: note })).code).toBe(
        sqlstates.declineNoteInvalid,
      )
    }
    expect(await stored('lessons', { id: lessonId })).toMatchObject({ declined_at: null })
    expect(
      (await rpc(c.admin, 'decline_lesson', { p_lesson: lessonId, p_version: 1, p_note: 'x'.repeat(500) })).code,
    ).toBeNull()
  })

  it('keeps the lesson shared with the note, the admin and the moment, and then refuses approval and a second decline', async () => {
    const { lessonId } = await lessonTree({ authorId: c.member.id, shared: true })
    expect(
      (await rpc(c.admin, 'decline_lesson', { p_lesson: lessonId, p_version: 1, p_note: ' Add a source. ' })).code,
    ).toBeNull()
    const row = await stored('lessons', { id: lessonId })
    expect(row).toMatchObject({ status: 'shared', declined_by: c.admin.id, decline_note: 'Add a source.' })
    expect(row?.declined_at).not.toBeNull()
    expect((await rpc(c.admin, 'approve_lesson', { p_lesson: lessonId, p_version: 1 })).code).toBe(
      sqlstates.lessonMoveNotFound,
    )
    expect((await rpc(c.admin, 'decline_lesson', { p_lesson: lessonId, p_version: 1, p_note: 'Again' })).code).toBe(
      sqlstates.lessonMoveNotFound,
    )
    expect(await stored('lessons', { id: lessonId })).toMatchObject({ status: 'shared' })
  })

  it('refuses a member and a draft', async () => {
    const shared = await lessonTree({ authorId: c.member.id, shared: true })
    expect(
      (await rpc(c.member, 'decline_lesson', { p_lesson: shared.lessonId, p_version: 1, p_note: 'No' })).code,
    ).toBe(sqlstates.lessonMoveForbidden)
    const draft = await lessonTree({ authorId: c.member.id })
    expect((await rpc(c.admin, 'decline_lesson', { p_lesson: draft.lessonId, p_version: 1, p_note: 'No' })).code).toBe(
      sqlstates.lessonMoveNotFound,
    )
  })
})

describe('copy_lesson (E11-REQ-46)', () => {
  const slide = () => ({ id: crypto.randomUUID(), layout: 'title', title: 'Hello' })

  async function sourceLesson(status: 'shared' | 'published') {
    const tree = await lessonTree({ authorId: c.member.id })
    const fileId = await newFile()
    await update(
      'lesson_activities',
      { id: tree.videoId },
      { transcript: [{ start: 0, text: 'Hi' }], title: 'Watch', description: 'What to look for.' },
    )
    const slides = (
      await insert('lesson_activities', {
        lesson_id: tree.lessonId,
        kind: 'slides',
        position: 3,
        content: { slides: [slide(), slide()] },
      })
    ).id as string
    await insert('lesson_sources', { lesson_id: tree.lessonId, kind: 'document', file_id: fileId, content: {} })
    await insert('lesson_flashcards', { lesson_id: tree.lessonId, position: 1, front: 'F', back: 'B' })
    await newCaptions(tree)
    await update('lesson_activities', { id: tree.quizId }, { content: { questions_shown: 3 } })
    await share(tree.lessonId)
    if (status === 'published')
      await update(
        'lessons',
        { id: tree.lessonId },
        { status: 'published', published_at: new Date().toISOString(), published_by: c.admin.id },
      )
    return { ...tree, slides, fileId }
  }

  it('keeps the uploaded image of a slide, with its description, in the copy', async () => {
    const tree = await lessonTree({ authorId: c.member.id })
    const file = (
      await insert('files', {
        purpose: 'slide_image',
        filename: 'a.png',
        media_type: 'image/png',
        size_bytes: 10,
        status: 'verified',
        verified_at: new Date().toISOString(),
        created_by: c.member.id,
      })
    ).id as string
    await insert('lesson_activities', {
      lesson_id: tree.lessonId,
      kind: 'slides',
      position: 3,
      content: { slides: [{ id: crypto.randomUUID(), layout: 'image', image: { file_id: file, alt: 'A door' } }] },
    })
    await share(tree.lessonId)
    const { data, code } = await rpc(c.member, 'copy_lesson', { p_lesson: tree.lessonId })
    expect(code).toBeNull()
    const copied = (
      await service
        .from('lesson_activities')
        .select('content')
        .eq('lesson_id', data as string)
        .eq('kind', 'slides')
        .single()
    ).data!.content.slides
    expect(copied[0].image).toEqual({ file_id: file, alt: 'A door' })
  })

  it.each(['shared', 'published'] as const)(
    'copies a %s lesson into a new draft of the author with new ids and the same content',
    async (status) => {
      const src = await sourceLesson(status)
      const { data, code } = await rpc(c.member, 'copy_lesson', { p_lesson: src.lessonId })
      expect(code).toBeNull()
      const id = data as string
      expect(id).not.toBe(src.lessonId)
      const quiz = await service.from('lesson_activities').select('content').eq('lesson_id', id).eq('kind', 'quiz')
      expect(quiz.data).toEqual([{ content: { questions_shown: 3 } }])
      expect(await stored('lessons', { id })).toMatchObject({
        status: 'draft',
        created_by: c.member.id,
        title: 'Lesson',
        goal: 'Goal',
        content_language: 'en',
        version: 1,
        shared_at: null,
        published_at: null,
      })

      const kinds = async (lessonId: string) =>
        (
          await service
            .from('lesson_activities')
            .select('id, kind, position, title, description, content, transcript')
            .eq('lesson_id', lessonId)
            .order('position')
        ).data ?? []
      const [from, to] = [await kinds(src.lessonId), await kinds(id)]
      expect(to.map((a) => [a.kind, a.position])).toEqual(from.map((a) => [a.kind, a.position]))
      expect(to[0]).toMatchObject({ title: 'Watch', description: 'What to look for.' })
      expect(to.some((a) => from.some((b) => b.id === a.id))).toBe(false)
      expect(to[0]!.transcript).toEqual([{ start: 0, text: 'Hi' }])
      const [oldSlides, newSlides] = [
        from[2]!.content.slides as { id: string; title: string }[],
        to[2]!.content.slides as { id: string; title: string }[],
      ]
      expect(newSlides.map((s) => s.title)).toEqual(oldSlides.map((s) => s.title))
      expect(newSlides.every((s) => !oldSlides.some((o) => o.id === s.id))).toBe(true)
      expect(new Set(newSlides.map((s) => s.id)).size).toBe(2)

      const questions =
        (await service.from('quiz_questions').select('id, activity_id, content').eq('lesson_id', id)).data ?? []
      expect(questions).toHaveLength(1)
      expect(questions[0]!.activity_id).toBe(to[1]!.id)
      const key = (await service.from('quiz_question_keys').select('key').eq('question_id', questions[0]!.id).single())
        .data
      const oldKey = (await service.from('quiz_question_keys').select('key').eq('question_id', src.questionId).single())
        .data
      expect(key?.key).toEqual(oldKey?.key)
      expect((await service.from('lesson_flashcards').select('front, back').eq('lesson_id', id)).data).toEqual([
        { front: 'F', back: 'B' },
      ])
      const sources = (await service.from('lesson_sources').select('kind, file_id').eq('lesson_id', id)).data ?? []
      expect(sources).toHaveLength(2)
      expect(sources.map((s) => s.file_id)).toContain(src.fileId)

      const captions = async (lessonId: string) =>
        (await service.from('lesson_captions').select('activity_id, language, passages').eq('lesson_id', lessonId))
          .data ?? []
      const [track] = await captions(src.lessonId)
      expect(await captions(id)).toEqual([{ ...track, activity_id: to[0]!.id }])

      // The copy is an ordinary draft: its author reads it and nobody else does.
      expect((await c.member.client.from('lessons').select('id').eq('id', id)).data).toHaveLength(1)
      expect((await c.other.client.from('lessons').select('id').eq('id', id)).data).toHaveLength(0)
    },
  )

  it('refuses another member, an admin who is not the author, a draft, a deleted lesson and a suspended author', async () => {
    const src = await sourceLesson('shared')
    expect((await rpc(c.other, 'copy_lesson', { p_lesson: src.lessonId })).code).toBe(sqlstates.lessonMoveNotFound)
    expect((await rpc(c.admin, 'copy_lesson', { p_lesson: src.lessonId })).code).toBe(sqlstates.lessonMoveNotFound)
    const draft = await lessonTree({ authorId: c.member.id })
    expect((await rpc(c.member, 'copy_lesson', { p_lesson: draft.lessonId })).code).toBe(sqlstates.lessonMoveNotFound)
    const gone = await lessonTree({ authorId: c.member.id, shared: true, deleted: true })
    expect((await rpc(c.member, 'copy_lesson', { p_lesson: gone.lessonId })).code).toBe(sqlstates.lessonMoveNotFound)
    const theirs = await lessonTree({ authorId: c.suspended.id, shared: true })
    expect((await rpc(c.suspended, 'copy_lesson', { p_lesson: theirs.lessonId })).code).toBe(
      sqlstates.lessonMoveForbidden,
    )
  })

  it('copies a declined lesson', async () => {
    const src = await lessonTree({ authorId: c.member.id, shared: true })
    await rpc(c.admin, 'decline_lesson', { p_lesson: src.lessonId, p_version: 1, p_note: 'Fix it' })
    expect((await rpc(c.member, 'copy_lesson', { p_lesson: src.lessonId })).code).toBeNull()
  })
})

describe('lesson_author (E11-REQ-42, E11-REQ-48)', () => {
  it('gives the name and portrait of the author, and nothing else, to any active member once published and to a member who accepted a shared lesson', async () => {
    await setMember(c.member.id, { display_name: 'Lan' })
    await service.from('members').update({ avatar: 'otter' }).eq('id', c.member.id)
    const shared = await lessonTree({ authorId: c.member.id, shared: true })
    const published = await lessonTree({ authorId: c.member.id, shared: true, publishedBy: c.admin.id })
    const author = async (lessonId: string) => (await c.other.client.rpc('lesson_author', { p_lesson: lessonId })).data
    const lan = [{ display_name: 'Lan', avatar: 'otter' }]
    expect(await author(published.lessonId)).toEqual(lan)
    expect(await author(shared.lessonId)).toEqual([])
    expect((await c.other.client.rpc('accept_lesson_share', { p_lesson: shared.lessonId })).error).toBeNull()
    expect(await author(shared.lessonId)).toEqual(lan)
  })

  it('gives nothing for a draft, a deleted lesson, a lesson never shared, or a caller who is not an active member', async () => {
    const draft = await lessonTree({ authorId: c.member.id })
    const gone = await lessonTree({ authorId: c.member.id, shared: true, deleted: true })
    // A lesson published before sharing existed has no author on record and no `shared_at`.
    const seeded = await lessonTree({ publishedBy: c.admin.id })
    const shared = await lessonTree({ authorId: c.member.id, shared: true })
    for (const id of [draft.lessonId, gone.lessonId, seeded.lessonId])
      expect((await c.other.client.rpc('lesson_author', { p_lesson: id })).data).toEqual([])
    expect((await c.suspended.client.rpc('lesson_author', { p_lesson: shared.lessonId })).data).toEqual([])
    expect((await c.anon.client.rpc('lesson_author', { p_lesson: shared.lessonId })).data ?? []).toEqual([])
  })
})
