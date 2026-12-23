import { beforeAll, describe, expect, it } from 'vitest'
import { courseCoverUrl, courseCoverUrls } from '@/server/privileged/course-covers'
import { rateFlashcard, readReviewSession } from '@/server/privileged/review-records'
import { storeObject } from '@/server/privileged/storage'
import { fakeEmbedding } from '@/tests/support/fake-model'
import { piece } from '@/tests/support/passages'
import {
  errorCode,
  insert,
  lessonTree,
  newCaller,
  newFlashcard,
  newCaptions,
  service,
  share,
  stored,
  update,
  type Caller,
} from '@/tests/support/onda-db'

// ADR-0040: who reads a course and a lesson, for each audience and each status.
type Status = 'draft' | 'published' | 'unpublished'
type Audience = 'everyone' | 'invited'
type Who = 'admin' | 'author' | 'courseMember' | 'other' | 'removedCourseMember'

let admin: Caller, author: Caller, courseMember: Caller, other: Caller, removedCourseMember: Caller
const callers = () => ({ admin, author, courseMember, other, removedCourseMember }) as Record<Who, Caller>
beforeAll(async () => {
  ;[admin, author, courseMember, other, removedCourseMember] = await Promise.all([
    newCaller({ is_admin: true }),
    newCaller(),
    newCaller(),
    newCaller(),
    newCaller(),
  ])
})

const addMember = async (courseId: string, who: Caller, removed = false) => {
  const id = (await insert('course_members', { course_id: courseId, member_id: who.id })).id as string
  if (removed) await update('course_members', { id }, { is_deleted: true })
  return id
}

const newCourse = async (audience: Audience, status: Status, members = true) => {
  const courseId = (await insert('courses', { title: 'Course', audience, status })).id as string
  if (members) {
    await addMember(courseId, courseMember)
    await addMember(courseId, removedCourseMember, true)
  }
  return courseId
}

// A published lesson of `author`, with every part a member can read, placed in the given courses (one lecture each).
async function lessonIn(courseIds: string[], opts: { shared?: boolean } = {}) {
  const t = await lessonTree({ authorId: author.id })
  const flashcardId = await newFlashcard(t.lessonId)
  const captionId = await newCaptions(t)
  await share(t.lessonId)
  if (!opts.shared)
    await update(
      'lessons',
      { id: t.lessonId },
      { status: 'published', published_at: new Date().toISOString(), published_by: admin.id },
    )
  const placements: { courseId: string; lectureId: string; placementId: string }[] = []
  for (const courseId of courseIds) {
    const lectureId = (await insert('lectures', { course_id: courseId, title: 'Lecture', position: 1 })).id as string
    const placementId = (
      await insert('lecture_lessons', {
        lecture_id: lectureId,
        course_id: courseId,
        lesson_id: t.lessonId,
        position: 1,
      })
    ).id as string
    placements.push({ courseId, lectureId, placementId })
  }
  return { ...t, flashcardId, captionId, placements }
}

const sees = async (who: Caller, table: string, id: string) =>
  ((await who.client.from(table).select('id').eq('id', id)).data?.length ?? 0) > 0

const courseOpen = (who: Who, audience: Audience, status: Status) =>
  who === 'admin' || (status === 'published' && (audience === 'everyone' || who === 'courseMember'))
const lessonOpen = (who: Who, audience: Audience, status: Status) =>
  who === 'admin' ||
  who === 'author' ||
  (status !== 'unpublished' && (audience === 'everyone' || who === 'courseMember'))

const audiences: Audience[] = ['everyone', 'invited']
const statuses: Status[] = ['draft', 'published', 'unpublished']
const whos: Who[] = ['admin', 'author', 'courseMember', 'other', 'removedCourseMember']

describe.each(audiences.flatMap((a) => statuses.map((s) => [a, s] as const)))(
  'a %s course that is %s',
  (audience, status) => {
    it('is read, with its lectures and placements, by the callers the rules name', async () => {
      const courseId = await newCourse(audience, status)
      const l = await lessonIn([courseId])
      const { lectureId, placementId } = l.placements[0]!
      for (const who of whos) {
        const open = courseOpen(who, audience, status)
        expect(await sees(callers()[who], 'courses', courseId), `${who} course`).toBe(open)
        expect(await sees(callers()[who], 'lectures', lectureId), `${who} lecture`).toBe(open)
        expect(await sees(callers()[who], 'lecture_lessons', placementId), `${who} placement`).toBe(open)
      }
    })

    it('opens its lesson, and every part of it, to the callers the rules name', async () => {
      const l = await lessonIn([await newCourse(audience, status)])
      for (const who of whos) {
        const open = lessonOpen(who, audience, status)
        const c = callers()[who]
        expect(await sees(c, 'lessons', l.lessonId), `${who} lesson`).toBe(open)
        expect(await sees(c, 'lesson_activities', l.videoId), `${who} activity`).toBe(open)
        expect(await sees(c, 'quiz_questions', l.questionId), `${who} question`).toBe(open)
        expect(await sees(c, 'lesson_flashcards', l.flashcardId), `${who} flashcard`).toBe(open)
        expect(await sees(c, 'lesson_captions', l.captionId), `${who} captions`).toBe(open)
      }
    })
  },
)

describe('a lesson that fails the gate', () => {
  it('stays open to the author and an admin when it is a draft or only shared', async () => {
    const courseId = await newCourse('invited', 'unpublished')
    const shared = await lessonIn([courseId], { shared: true })
    expect(await sees(author, 'lessons', shared.lessonId)).toBe(true)
    expect(await sees(admin, 'lessons', shared.lessonId)).toBe(true)
    expect(await sees(other, 'lessons', shared.lessonId)).toBe(false)
  })

  it('is open to everyone when it is in no course, or only in a deleted course', async () => {
    const free = await lessonIn([])
    for (const who of whos) expect(await sees(callers()[who], 'lessons', free.lessonId), who).toBe(true)
    const courseId = await newCourse('invited', 'published')
    const gone = await lessonIn([courseId])
    expect(await sees(other, 'lessons', gone.lessonId)).toBe(false)
    await update('courses', { id: courseId }, { is_deleted: true })
    expect(await sees(other, 'lessons', gone.lessonId)).toBe(true)
  })

  it('follows the courses that place it: open while one of them is open to the member', async () => {
    const hidden = await newCourse('invited', 'published', false)
    const open = await newCourse('everyone', 'published', false)
    const l = await lessonIn([hidden, open])
    expect(await sees(other, 'lessons', l.lessonId)).toBe(true)
    // The placement in the hidden course is still hidden.
    expect(await sees(other, 'lecture_lessons', l.placements[0]!.placementId)).toBe(false)
    expect(await sees(other, 'lecture_lessons', l.placements[1]!.placementId)).toBe(true)
    await update('courses', { id: open }, { status: 'unpublished' })
    expect(await sees(other, 'lessons', l.lessonId)).toBe(false)
    await update('courses', { id: open }, { status: 'published' })
    await update('courses', { id: hidden }, { status: 'unpublished' })
    expect(await sees(other, 'lessons', l.lessonId)).toBe(true)
  })

  it('opens on a draft course for everyone, and stays hidden in a draft course for invited members', async () => {
    const l = await lessonIn([await newCourse('everyone', 'draft', false)])
    expect(await sees(other, 'lessons', l.lessonId)).toBe(true)
    const m = await lessonIn([await newCourse('invited', 'draft', false)])
    expect(await sees(other, 'lessons', m.lessonId)).toBe(false)
  })

  it('opens again at once when the member is added, and closes when the member is removed', async () => {
    const courseId = await newCourse('invited', 'published', false)
    const l = await lessonIn([courseId])
    expect(await sees(other, 'lessons', l.lessonId)).toBe(false)
    const row = await addMember(courseId, other)
    expect(await sees(other, 'lessons', l.lessonId)).toBe(true)
    expect(await sees(other, 'courses', courseId)).toBe(true)
    await update('course_members', { id: row }, { is_deleted: true })
    expect(await sees(other, 'lessons', l.lessonId)).toBe(false)
    expect(await sees(other, 'courses', courseId)).toBe(false)
  })

  it('returns no passage of the lesson from the companion search, and no author name', async () => {
    const model = 'openai-compatible:course-gate'
    const courseId = await newCourse('invited', 'published', false)
    const l = await lessonIn([courseId])
    await piece(l.lessonId, model, { text: 'Plain words.' })
    const search = (who: Caller) =>
      who.client.rpc('search_lesson_passages', {
        query_text: 'Plain words.',
        query_embedding: JSON.stringify(fakeEmbedding('Plain words.')),
        query_model: model,
        match_count: 30,
      })
    const found = async (who: Caller) =>
      ((await search(who)).data ?? []).filter((r: { lesson_id: string }) => r.lesson_id === l.lessonId).length
    expect(await found(other)).toBe(0)
    expect(await found(admin)).toBe(1)
    await addMember(courseId, other)
    expect(await found(other)).toBe(1)
    const hidden = await newCourse('invited', 'published', false)
    const m = await lessonIn([hidden])
    const name = (who: Caller) => who.client.rpc('lesson_author', { p_lesson: m.lessonId })
    expect(((await name(other)).data ?? []).length).toBe(0)
    expect(((await name(admin)).data ?? []).length).toBe(1)
  })

  it('refuses a companion run about it', async () => {
    const l = await lessonIn([await newCourse('invited', 'published', false)])
    const start = (who: Caller) =>
      who.client.rpc('start_agent_run', {
        p_message_id: crypto.randomUUID(),
        p_agent_key: 'may',
        p_text: 'hi',
        p_definition_hash: 'x',
        p_lesson_id: l.lessonId,
      })
    expect((await start(other)).error?.code).toBe('ON004')
    expect((await start(author)).error?.code).not.toBe('ON004')
  })
})

describe('learning records of a gated lesson', () => {
  it('stay while the course is unpublished and count again when it is published', async () => {
    const courseId = await newCourse('everyone', 'published', false)
    const l = await lessonIn([courseId])
    await insert('activity_progress', { member_id: other.id, activity_id: l.videoId, lesson_id: l.lessonId })
    await insert('question_attempts', {
      id: crypto.randomUUID(),
      member_id: other.id,
      question_id: l.questionId,
      lesson_id: l.lessonId,
      response: { choice_id: crypto.randomUUID() },
      is_correct: true,
    })
    const mine = async () => ({
      progress: (await other.client.from('activity_progress').select('id').eq('lesson_id', l.lessonId)).data?.length,
      attempts: (await other.client.from('question_attempts').select('id').eq('lesson_id', l.lessonId)).data?.length,
    })
    expect(await mine()).toEqual({ progress: 1, attempts: 1 })
    await update('courses', { id: courseId }, { status: 'unpublished' })
    expect(await sees(other, 'lessons', l.lessonId)).toBe(false)
    expect(await mine()).toEqual({ progress: 1, attempts: 1 })
    await update('courses', { id: courseId }, { status: 'published' })
    expect(await sees(other, 'lessons', l.lessonId)).toBe(true)
    expect(await mine()).toEqual({ progress: 1, attempts: 1 })
  })

  it('leave the daily review without the item while the lesson is gated', async () => {
    const courseId = await newCourse('invited', 'published', false)
    const l = await lessonIn([courseId])
    const due = new Date(Date.now() - 60_000).toISOString()
    await insert('review_items', { member_id: other.id, lesson_id: l.lessonId, question_id: l.questionId, due_at: due })
    const now = new Date()
    const bounds = {
      p_now: now.toISOString(),
      p_day_start: new Date(now.getTime() - 86_400_000).toISOString(),
      p_day_end: new Date(now.getTime() + 86_400_000).toISOString(),
    }
    const lessons = async () =>
      ((await other.client.rpc('review_session', bounds)).data ?? []).map((r: { lesson_id: string }) => r.lesson_id)
    expect(await lessons()).not.toContain(l.lessonId)
    await addMember(courseId, other)
    expect(await lessons()).toContain(l.lessonId)
  })
})

describe('the daily review rating of a gated lesson', () => {
  const clock = { now: () => new Date(), timeZone: 'UTC' }
  const dueItem = async (who: Caller, lessonId: string, flashcardId: string) =>
    (
      await insert('review_items', {
        member_id: who.id,
        lesson_id: lessonId,
        flashcard_id: flashcardId,
        due_at: new Date(Date.now() - 60_000).toISOString(),
      })
    ).id as string
  const rate = (who: Caller, itemId: string) =>
    rateFlashcard({ member: who.client, service, clock }, who.id, {
      ratingId: crypto.randomUUID(),
      itemId,
      rating: 'good',
    })

  it('ignores the gated item when it ends the review, refuses it, and accepts it again with access', async () => {
    const who = await newCaller()
    const open = await lessonIn([await newCourse('everyone', 'published', false)])
    const courseId = await newCourse('invited', 'published', false)
    const gated = await lessonIn([courseId])
    const openItem = await dueItem(who, open.lessonId, open.flashcardId)
    const gatedItem = await dueItem(who, gated.lessonId, gated.flashcardId)

    const offered = await readReviewSession({ member: who.client, service, clock }, who.id)
    expect(offered.success && offered.data.map((c) => c.itemId)).toEqual([openItem])

    const now = new Date()
    const refused = await service.rpc('store_review_rating', {
      p_id: crypto.randomUUID(),
      p_member: who.id,
      p_item: gatedItem,
      p_rating: 'good',
      p_schedule: {},
      p_due_at: now.toISOString(),
      p_now: now.toISOString(),
      p_day_start: new Date(now.getTime() - 86_400_000).toISOString(),
      p_day_end: new Date(now.getTime() + 86_400_000).toISOString(),
    })
    expect(refused.error?.code).toBe('ON011')

    const last = await rate(who, openItem)
    expect(last.success && last.data.starEarned).toBe(true)
    expect((await service.from('review_ratings').select('ends_review').eq('member_id', who.id)).data).toEqual([
      { ends_review: true },
    ])

    await addMember(courseId, who)
    expect((await rate(who, gatedItem)).success).toBe(true)
  })
})

describe('courses.status', () => {
  const newOne = async (status: Status) => (await insert('courses', { title: 'C', status })).id as string

  it('moves draft to published, and between published and unpublished', async () => {
    const id = await newOne('draft')
    for (const status of ['published', 'unpublished', 'published', 'unpublished'] as const) {
      expect(await errorCode(admin.client.from('courses').update({ status }).eq('id', id))).toBeNull()
      expect(await stored('courses', { id })).toMatchObject({ status })
    }
    expect((await stored('courses', { id }))?.published_at).toBeNull()
  })

  it('refuses a return to draft', async () => {
    for (const from of ['published', 'unpublished'] as const) {
      const id = await newOne(from)
      expect(await errorCode(service.from('courses').update({ status: 'draft' }).eq('id', id))).toBe('23514')
      expect(await stored('courses', { id })).toMatchObject({ status: from })
    }
  })

  it('refuses an unknown audience', async () => {
    expect(await errorCode(service.from('courses').insert({ title: 'C', audience: 'team' }))).toBe('23514')
    expect((await insert('courses', { title: 'C' })).audience).toBe('everyone')
  })
})

describe('course_members', () => {
  it('lets an admin add and soft-delete a member, and no one else', async () => {
    const courseId = await newCourse('invited', 'published', false)
    const row = { id: crypto.randomUUID(), course_id: courseId, member_id: other.id }
    await other.client.from('course_members').insert(row)
    expect(await stored('course_members', { id: row.id })).toBeNull()
    expect(await errorCode(admin.client.from('course_members').insert(row))).toBeNull()
    expect(await stored('course_members', { id: row.id })).toMatchObject({ created_by: admin.id })
    await other.client.from('course_members').update({ is_deleted: true }).eq('id', row.id)
    expect(await stored('course_members', { id: row.id })).toMatchObject({ is_deleted: false })
    await admin.client.from('course_members').update({ is_deleted: true }).eq('id', row.id)
    expect(await stored('course_members', { id: row.id })).toMatchObject({ is_deleted: true, deleted_by: admin.id })
    await other.client.from('course_members').delete().eq('id', row.id)
    expect(await stored('course_members', { id: row.id })).not.toBeNull()
  })

  it('shows a member only their own live rows, and an admin every live row', async () => {
    const courseId = await newCourse('everyone', 'published')
    const rows = (await service.from('course_members').select('id, member_id, is_deleted').eq('course_id', courseId))
      .data!
    const mine = rows.find((r) => r.member_id === courseMember.id)!
    const removed = rows.find((r) => r.member_id === removedCourseMember.id)!
    expect(await sees(courseMember, 'course_members', mine.id)).toBe(true)
    expect(await sees(other, 'course_members', mine.id)).toBe(false)
    expect(await sees(removedCourseMember, 'course_members', removed.id)).toBe(false)
    expect(await sees(admin, 'course_members', mine.id)).toBe(true)
    expect(await sees(admin, 'course_members', removed.id)).toBe(false)
    await update('courses', { id: courseId }, { status: 'unpublished' })
    expect(await sees(courseMember, 'course_members', mine.id)).toBe(false)
  })

  it('refuses a second live row for one member, and accepts a new one after removal', async () => {
    const courseId = await newCourse('invited', 'published', false)
    await addMember(courseId, other)
    expect(await errorCode(service.from('course_members').insert({ course_id: courseId, member_id: other.id }))).toBe(
      '23505',
    )
    await update('course_members', { course_id: courseId, member_id: other.id }, { is_deleted: true })
    expect(
      await errorCode(service.from('course_members').insert({ course_id: courseId, member_id: other.id })),
    ).toBeNull()
  })

  it('never changes its course or member', async () => {
    const courseId = await newCourse('invited', 'published', false)
    const id = await addMember(courseId, other)
    expect(await errorCode(service.from('course_members').update({ member_id: author.id }).eq('id', id))).toBe('23514')
    expect(
      await errorCode(
        service
          .from('course_members')
          .update({ course_id: await newCourse('everyone', 'draft', false) })
          .eq('id', id),
      ),
    ).toBe('23514')
  })
})

describe('the course cover', () => {
  const PNG = Uint8Array.from(
    atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='),
    (c) => c.charCodeAt(0),
  )
  const cover = async () => {
    const id = (
      await insert('files', {
        purpose: 'course_cover',
        filename: 'c.png',
        media_type: 'image/png',
        size_bytes: PNG.length,
        status: 'verified',
        verified_at: new Date().toISOString(),
      })
    ).id as string
    expect((await storeObject(service, { id, purpose: 'course_cover' }, PNG, 'image/png')).success).toBe(true)
    return id
  }
  const url = (who: Caller, courseId: string) => courseCoverUrl({ member: who.client, service }, who.id, courseId)

  it('names only a course_cover file', async () => {
    const courseId = await newCourse('everyone', 'draft', false)
    const video = (
      await insert('files', { purpose: 'video', filename: 'a.mp4', media_type: 'video/mp4', size_bytes: 1 })
    ).id as string
    expect(await errorCode(service.from('courses').update({ cover_file_id: video }).eq('id', courseId))).toBe('23514')
    expect(
      await errorCode(
        service
          .from('courses')
          .update({ cover_file_id: await cover() })
          .eq('id', courseId),
      ),
    ).toBeNull()
  })

  it('is signed for a caller who reads the course, and the link serves the image', async () => {
    const courseId = await newCourse('invited', 'published')
    await update('courses', { id: courseId }, { cover_file_id: await cover() })
    const signed = await url(courseMember, courseId)
    expect(signed.success && signed.data).toBeTruthy()
    const res = await fetch(signed.success ? signed.data! : '')
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('image/png')
    const adminUrl = await url(admin, courseId)
    expect(adminUrl.success && adminUrl.data).toBeTruthy()
  })

  it('is not signed for a caller who cannot read the course, or for a course without one', async () => {
    const courseId = await newCourse('invited', 'published')
    await update('courses', { id: courseId }, { cover_file_id: await cover() })
    for (const who of [other, removedCourseMember])
      expect(await url(who, courseId)).toEqual({ success: true, data: null })
    const free = await newCourse('everyone', 'published', false)
    expect(await url(other, free)).toEqual({ success: true, data: null })
    await update('courses', { id: courseId }, { status: 'unpublished' })
    expect(await url(courseMember, courseId)).toEqual({ success: true, data: null })
  })

  it('is signed in one call only for the courses the caller reads', async () => {
    const mine = await newCourse('invited', 'published')
    const hidden = await newCourse('invited', 'published', false)
    const open = await newCourse('everyone', 'published', false)
    for (const id of [mine, hidden]) await update('courses', { id }, { cover_file_id: await cover() })
    const urls = await courseCoverUrls({ member: courseMember.client, service }, courseMember.id, [mine, hidden, open])
    expect(urls.success && [...urls.data.keys()]).toEqual([mine])
    expect(await fetch(urls.success ? urls.data.get(mine)! : '').then((r) => r.status)).toBe(200)
    const none = await courseCoverUrls({ member: other.client, service }, other.id, [mine, hidden, open])
    expect(none.success && none.data.size).toBe(0)
  })
})
