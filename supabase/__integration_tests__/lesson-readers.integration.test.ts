import { readdirSync, readFileSync } from 'node:fs'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  callers,
  errorCode,
  insert,
  lessonTree,
  newCaller,
  newCaptions,
  newFlashcard,
  newReference,
  service,
  share,
  stored,
  update,
  type Caller,
  type Callers,
} from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

// Who reads a shared and a published lesson, the accept and preview of a shared link, and the rows of lesson_readers.
const sql = postgres(localStack().dbUrl, { max: 1 })
afterAll(() => sql.end())

// `c.member` is the author of every lesson here.
let c: Callers, reader: Caller, invited: Caller
beforeAll(async () => {
  ;[c, reader, invited] = await Promise.all([callers(), newCaller(), newCaller()])
  await update('members', { id: c.member.id }, { display_name: 'Ada' })
})

const accept = (who: Caller, lessonId: string) => who.client.rpc('accept_lesson_share', { p_lesson: lessonId })
const preview = (who: Caller, lessonId: string) => who.client.rpc('shared_lesson_preview', { p_lesson: lessonId })
const sees = async (who: Caller, table: string, id: string) =>
  ((await who.client.from(table).select('id').eq('id', id)).data?.length ?? 0) > 0
const rowsOf = async (lessonId: string, memberId: string) =>
  (await service.from('lesson_readers').select('id').eq('lesson_id', lessonId).eq('member_id', memberId)).data!.length

async function sharedLesson(status: 'shared' | 'published' = 'shared') {
  const t = await lessonTree({ authorId: c.member.id })
  const flashcardId = await newFlashcard(t.lessonId)
  const captionId = await newCaptions(t)
  const referenceId = await newReference(t.lessonId)
  await share(t.lessonId)
  if (status === 'published')
    await update(
      'lessons',
      { id: t.lessonId },
      { status: 'published', published_at: new Date().toISOString(), published_by: c.admin.id },
    )
  return { ...t, flashcardId, captionId, referenceId }
}

async function invite(lessonId: string, who: Caller) {
  const courseId = (
    await insert('courses', { title: 'Course', audience: 'invited', status: 'published', created_by: c.admin.id })
  ).id as string
  const lectureId = (await insert('lectures', { course_id: courseId, title: 'Lecture', position: 1 })).id as string
  await insert('lecture_lessons', { lecture_id: lectureId, course_id: courseId, lesson_id: lessonId, position: 1 })
  await insert('course_members', { course_id: courseId, member_id: who.id })
  return courseId
}

describe.each(['shared', 'published'] as const)('a %s lesson', (status) => {
  it('opens itself and its parts to the callers the rules name, and keys and notes to author and admin', async () => {
    const l = await sharedLesson(status)
    await invite(l.lessonId, invited)
    expect((await accept(reader, l.lessonId)).error).toBeNull()

    const cases: [string, Caller, boolean, boolean][] = [
      // name, caller, reads the lesson, reads keys and sources
      ['author', c.member, true, true],
      ['admin', c.admin, true, true],
      ['reader', reader, true, false],
      ['invited course member', invited, true, false],
      ['another member', c.other, status === 'published', false],
      ['suspended', c.suspended, false, false],
      ['removed', c.removed, false, false],
      ['signed out', c.anon, false, false],
    ]
    for (const [name, who, open, secret] of cases) {
      expect(await sees(who, 'lessons', l.lessonId), `${name} lesson`).toBe(open)
      expect(await sees(who, 'lesson_activities', l.videoId), `${name} activity`).toBe(open)
      expect(await sees(who, 'quiz_questions', l.questionId), `${name} question`).toBe(open)
      expect(await sees(who, 'lesson_flashcards', l.flashcardId), `${name} flashcard`).toBe(open)
      expect(await sees(who, 'lesson_captions', l.captionId), `${name} captions`).toBe(open)
      expect(await sees(who, 'lesson_sources', l.referenceId), `${name} reference`).toBe(open)
      const keys = await who.client.from('quiz_question_keys').select('question_id').eq('question_id', l.questionId)
      expect((keys.data?.length ?? 0) > 0, `${name} key`).toBe(secret)
      expect(await sees(who, 'lesson_sources', l.sourceId), `${name} source`).toBe(secret)
    }
  })
})

describe('an accepted reader', () => {
  it('gets the author name and a companion run, and loses both when the lesson is deleted', async () => {
    const l = await sharedLesson()
    const who = await newCaller()
    const author = async () => (await who.client.rpc('lesson_author', { p_lesson: l.lessonId })).data
    const run = async () =>
      (
        await who.client.rpc('start_agent_run', {
          p_message_id: crypto.randomUUID(),
          p_agent_key: 'may',
          p_text: 'hi',
          p_definition_hash: 'x',
          p_lesson_id: l.lessonId,
        })
      ).error?.code
    expect(await author()).toEqual([])
    expect(await run()).toBe('ON004')
    await accept(who, l.lessonId)
    expect(await author()).toHaveLength(1)
    expect(await run()).not.toBe('ON004')
    await update('lessons', { id: l.lessonId }, { is_deleted: true })
    expect(await sees(who, 'lessons', l.lessonId)).toBe(false)
    expect(await author()).toEqual([])
  })
})

describe('accept_lesson_share', () => {
  it('adds one row for a shared lesson, however often it is called', async () => {
    const l = await sharedLesson()
    expect((await accept(c.other, l.lessonId)).error).toBeNull()
    expect((await accept(c.other, l.lessonId)).error).toBeNull()
    expect(await rowsOf(l.lessonId, c.other.id)).toBe(1)
  })

  it('succeeds without a row for a published lesson', async () => {
    const l = await sharedLesson('published')
    expect((await accept(c.other, l.lessonId)).error).toBeNull()
    expect(await rowsOf(l.lessonId, c.other.id)).toBe(0)
  })

  it('refuses a draft, a deleted and an unknown lesson', async () => {
    const draft = await lessonTree({ authorId: c.member.id })
    const gone = await lessonTree({ authorId: c.member.id, shared: true, deleted: true })
    for (const id of [draft.lessonId, gone.lessonId, crypto.randomUUID()])
      expect((await accept(c.other, id)).error?.code).toBe('ON040')
    expect(await rowsOf(draft.lessonId, c.other.id)).toBe(0)
  })

  it('refuses a caller who is not an active member', async () => {
    const l = await sharedLesson()
    for (const who of [c.suspended, c.removed]) expect((await accept(who, l.lessonId)).error?.code).toBe('ON022')
    expect((await accept(c.anon, l.lessonId)).error).not.toBeNull()
    expect(await rowsOf(l.lessonId, c.suspended.id)).toBe(0)
  })
})

describe('approve_public_course', () => {
  it('leaves the course members, and nobody else, with the shared lessons they could read', async () => {
    const l = await sharedLesson()
    const courseId = await invite(l.lessonId, invited)
    await update('courses', { id: courseId }, { public_requested_at: new Date().toISOString() })
    expect(await sees(invited, 'lessons', l.lessonId)).toBe(true)
    expect((await c.admin.client.rpc('approve_public_course', { p_course: courseId })).error).toBeNull()
    expect(await sees(invited, 'lessons', l.lessonId)).toBe(true)
    expect(await sees(c.other, 'lessons', l.lessonId)).toBe(false)
  })
})

describe('shared_lesson_preview', () => {
  it('shows title, goal and author to any active member, reader or not', async () => {
    for (const status of ['shared', 'published'] as const) {
      const l = await sharedLesson(status)
      expect((await preview(c.other, l.lessonId)).data).toEqual([
        { title: 'Lesson', goal: 'Goal', display_name: 'Ada', avatar: expect.toBeOneOf([expect.any(String), null]) },
      ])
    }
  })

  it('returns no row for a draft or a deleted lesson', async () => {
    const draft = await lessonTree({ authorId: c.member.id })
    const gone = await lessonTree({ authorId: c.member.id, shared: true, deleted: true })
    for (const id of [draft.lessonId, gone.lessonId]) expect((await preview(c.other, id)).data).toEqual([])
  })

  it('refuses a caller who is not an active member', async () => {
    const l = await sharedLesson()
    for (const who of [c.suspended, c.removed]) expect((await preview(who, l.lessonId)).error?.code).toBe('ON022')
    expect((await preview(c.anon, l.lessonId)).error).not.toBeNull()
  })
})

describe('lesson_readers', () => {
  it('shows a member their own rows and nobody else any', async () => {
    const l = await sharedLesson()
    await accept(reader, l.lessonId)
    const id = (await stored('lesson_readers', { lesson_id: l.lessonId, member_id: reader.id }))!.id as string
    expect(await sees(reader, 'lesson_readers', id)).toBe(true)
    for (const who of [c.member, c.admin, c.other, c.anon]) expect(await sees(who, 'lesson_readers', id)).toBe(false)
  })

  it('takes no direct insert, update or delete from a member', async () => {
    const l = await sharedLesson()
    const row = { lesson_id: l.lessonId, member_id: c.other.id }
    for (const who of [c.other, c.admin])
      expect(await errorCode(who.client.from('lesson_readers').insert(row))).toBe('42501')
    await accept(reader, l.lessonId)
    const mine = reader.client.from('lesson_readers')
    expect(await errorCode(mine.update({ member_id: c.other.id }).eq('lesson_id', l.lessonId))).toBe('42501')
    expect(await errorCode(reader.client.from('lesson_readers').delete().eq('lesson_id', l.lessonId))).toBe('42501')
    expect(await rowsOf(l.lessonId, reader.id)).toBe(1)
  })

  // The migration ran on an empty database, so its statement is run again here and rolled back.
  it('is backfilled for members with a record on a shared lesson', async () => {
    const dir = 'supabase/migrations'
    const file = readdirSync(dir).find((f) => f.endsWith('_lesson_readers.sql'))!
    const backfill = readFileSync(`${dir}/${file}`, 'utf8').match(
      /insert into public\.lesson_readers \(lesson_id, member_id\)\s*select learned[\s\S]*?;/,
    )![0]

    const [attempted, progressed, reviewing] = await Promise.all([newCaller(), newCaller(), newCaller()])
    const l = await sharedLesson()
    const published = await sharedLesson('published')
    await insert('question_attempts', {
      id: crypto.randomUUID(),
      member_id: attempted.id,
      question_id: l.questionId,
      lesson_id: l.lessonId,
      response: { choice_id: crypto.randomUUID() },
      is_correct: true,
    })
    await insert('activity_progress', { member_id: progressed.id, activity_id: l.videoId, lesson_id: l.lessonId })
    await insert('activity_progress', {
      member_id: progressed.id,
      activity_id: published.videoId,
      lesson_id: published.lessonId,
    })
    await insert('review_items', {
      member_id: reviewing.id,
      lesson_id: l.lessonId,
      question_id: l.questionId,
      due_at: new Date().toISOString(),
    })

    const rollback = new Error('rollback')
    let rows: { lesson_id: string; member_id: string }[] = []
    await sql
      .begin(async (tx) => {
        await tx.unsafe(backfill)
        rows = await tx`select lesson_id, member_id from public.lesson_readers
          where lesson_id in ${tx([l.lessonId, published.lessonId])}`
        throw rollback
      })
      .catch((e) => {
        if (e !== rollback) throw e
      })
    expect(rows.map((r) => `${r.lesson_id} ${r.member_id}`).sort()).toEqual(
      [attempted, progressed, reviewing].map((m) => `${l.lessonId} ${m.id}`).sort(),
    )
  })
})
