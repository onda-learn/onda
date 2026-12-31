import { readdirSync } from 'node:fs'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import * as storage from '@/server/privileged/storage'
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

// Who reads a course, and which lessons a course brings to a member. Accepted links are in lesson-readers.
type Status = 'draft' | 'published' | 'unpublished' | 'disabled'
type Audience = 'everyone' | 'invited'
type Who = 'owner' | 'admin' | 'author' | 'courseMember' | 'other' | 'removedCourseMember'

let owner: Caller, admin: Caller, author: Caller, courseMember: Caller, other: Caller, removedCourseMember: Caller
const callers = () => ({ owner, admin, author, courseMember, other, removedCourseMember }) as Record<Who, Caller>
beforeAll(async () => {
  ;[owner, admin, author, courseMember, other, removedCourseMember] = await Promise.all([
    newCaller(),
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

const disabled = () => ({
  status: 'disabled',
  disabled_at: new Date().toISOString(),
  disabled_by: admin.id,
  disable_note: 'Off topic',
})

const newCourse = async (audience: Audience, status: Status, members = true) => {
  const courseId = (
    await insert('courses', {
      title: 'Course',
      audience,
      created_by: owner.id,
      ...(status === 'disabled' ? disabled() : { status }),
    })
  ).id as string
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
  who === 'owner' || who === 'admin' || (status === 'published' && (audience === 'everyone' || who === 'courseMember'))
// A published lesson is open to every member; a shared one, only through a published invited course.
const lessonOpen = (who: Who, audience: Audience, status: Status, shared: boolean) =>
  !shared ||
  who === 'admin' ||
  who === 'author' ||
  (who === 'courseMember' && audience === 'invited' && status === 'published')
// The owner of a course reads every placement; another reader, the ones whose lesson the course brings them.
const placementOpen = (who: Who, audience: Audience, status: Status, shared: boolean) =>
  courseOpen(who, audience, status) &&
  (who === 'owner' || who === 'admin' || !shared || (audience === 'invited' && who === 'courseMember'))

const audiences: Audience[] = ['everyone', 'invited']
const statuses: Status[] = ['draft', 'published', 'unpublished', 'disabled']
const whos: Who[] = ['owner', 'admin', 'author', 'courseMember', 'other', 'removedCourseMember']

describe.each(audiences.flatMap((a) => statuses.map((s) => [a, s] as const)))(
  'a %s course that is %s',
  (audience, status) => {
    it.each([false, true])(
      'is read, with its lectures and placements, by the callers the rules name (shared lesson: %s)',
      async (shared) => {
        const courseId = await newCourse(audience, status)
        const l = await lessonIn([courseId], { shared })
        const { lectureId, placementId } = l.placements[0]!
        for (const who of whos) {
          const open = courseOpen(who, audience, status)
          expect(await sees(callers()[who], 'courses', courseId), `${who} course`).toBe(open)
          expect(await sees(callers()[who], 'lectures', lectureId), `${who} lecture`).toBe(open)
          expect(await sees(callers()[who], 'lecture_lessons', placementId), `${who} placement`).toBe(
            placementOpen(who, audience, status, shared),
          )
        }
      },
    )

    it.each([false, true])(
      'opens its lesson, and every part of it, to the callers the rules name (shared lesson: %s)',
      async (shared) => {
        const l = await lessonIn([await newCourse(audience, status)], { shared })
        for (const who of whos) {
          const open = lessonOpen(who, audience, status, shared)
          const c = callers()[who]
          expect(await sees(c, 'lessons', l.lessonId), `${who} lesson`).toBe(open)
          expect(await sees(c, 'lesson_activities', l.videoId), `${who} activity`).toBe(open)
          expect(await sees(c, 'quiz_questions', l.questionId), `${who} question`).toBe(open)
          expect(await sees(c, 'lesson_flashcards', l.flashcardId), `${who} flashcard`).toBe(open)
          expect(await sees(c, 'lesson_captions', l.captionId), `${who} captions`).toBe(open)
        }
      },
    )
  },
)

// A shared lesson in a published invited course: what a member who is not in it cannot reach.
const sharedInCourse = async () => {
  const courseId = await newCourse('invited', 'published', false)
  return { courseId, ...(await lessonIn([courseId], { shared: true })) }
}

describe('a shared lesson brought by a course', () => {
  it('opens at once when the member is added, and closes when the member is removed', async () => {
    const l = await sharedInCourse()
    expect(await sees(other, 'lessons', l.lessonId)).toBe(false)
    const row = await addMember(l.courseId, other)
    expect(await sees(other, 'lessons', l.lessonId)).toBe(true)
    expect(await sees(other, 'courses', l.courseId)).toBe(true)
    await update('course_members', { id: row }, { is_deleted: true })
    expect(await sees(other, 'lessons', l.lessonId)).toBe(false)
    expect(await sees(other, 'courses', l.courseId)).toBe(false)
  })

  it('closes when the course is deleted, and follows any of the courses that place it', async () => {
    const hidden = await newCourse('invited', 'published', false)
    const open = await newCourse('invited', 'published', false)
    await addMember(open, other)
    const l = await lessonIn([hidden, open], { shared: true })
    expect(await sees(other, 'lessons', l.lessonId)).toBe(true)
    // The placement in the course without the member is still hidden.
    expect(await sees(other, 'lecture_lessons', l.placements[0]!.placementId)).toBe(false)
    expect(await sees(other, 'lecture_lessons', l.placements[1]!.placementId)).toBe(true)
    await update('courses', { id: open }, { is_deleted: true })
    expect(await sees(other, 'lessons', l.lessonId)).toBe(false)
  })

  it('gives its author name and a companion run to the course members only', async () => {
    const l = await sharedInCourse()
    const name = async (who: Caller) =>
      ((await who.client.rpc('lesson_author', { p_lesson: l.lessonId })).data ?? []).length
    const start = async (who: Caller) =>
      (
        await who.client.rpc('start_agent_run', {
          p_message_id: crypto.randomUUID(),
          p_agent_key: 'may',
          p_text: 'hi',
          p_definition_hash: 'x',
          p_lesson_id: l.lessonId,
        })
      ).error?.code
    expect(await name(other)).toBe(0)
    expect(await start(other)).toBe('ON004')
    expect(await name(admin)).toBe(1)
    expect(await start(author)).not.toBe('ON004')
    await addMember(l.courseId, courseMember)
    expect(await name(courseMember)).toBe(1)
    expect(await start(courseMember)).not.toBe('ON004')
  })
})

describe('a published lesson in an invited course', () => {
  it('is found by the companion search of a member who is not in the course', async () => {
    const model = 'openai-compatible:course-gate'
    const l = await lessonIn([await newCourse('invited', 'published', false)])
    await piece(l.lessonId, model, { text: 'Plain words.' })
    const { data } = await other.client.rpc('search_lesson_passages', {
      query_text: 'Plain words.',
      query_embedding: JSON.stringify(fakeEmbedding('Plain words.')),
      query_model: model,
      match_count: 30,
    })
    expect((data ?? []).filter((r: { lesson_id: string }) => r.lesson_id === l.lessonId)).toHaveLength(1)
  })
})

describe('learning records of a lesson a course brings', () => {
  it('stay while the course is unpublished and count again when it is published', async () => {
    const l = await sharedInCourse()
    await addMember(l.courseId, other)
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
    await update('courses', { id: l.courseId }, { status: 'unpublished' })
    expect(await sees(other, 'lessons', l.lessonId)).toBe(false)
    expect(await mine()).toEqual({ progress: 1, attempts: 1 })
    await update('courses', { id: l.courseId }, { status: 'published' })
    expect(await sees(other, 'lessons', l.lessonId)).toBe(true)
    expect(await mine()).toEqual({ progress: 1, attempts: 1 })
  })

  it('leave the daily review without the item while the lesson is closed to the member', async () => {
    const l = await sharedInCourse()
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
    await addMember(l.courseId, other)
    expect(await lessons()).toContain(l.lessonId)
  })
})

describe('the daily review rating of a closed lesson', () => {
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
    const gated = await lessonIn([courseId], { shared: true })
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

describe('courses.status and audience', () => {
  it('refuses a return to draft', async () => {
    for (const from of ['published', 'unpublished'] as const) {
      const id = await newCourse('invited', from, false)
      expect(await errorCode(service.from('courses').update({ status: 'draft' }).eq('id', id))).toBe('23514')
      expect(await stored('courses', { id })).toMatchObject({ status: from })
    }
  })

  it('refuses an unknown audience, and starts as invited', async () => {
    expect(await errorCode(service.from('courses').insert({ title: 'C', audience: 'team' }))).toBe('23514')
    expect((await insert('courses', { title: 'C' })).audience).toBe('invited')
  })
})

describe('course_members', () => {
  it('lets the owner or an admin add and soft-delete a member, and no one else', async () => {
    const courseId = await newCourse('invited', 'published', false)
    const row = { id: crypto.randomUUID(), course_id: courseId, member_id: other.id }
    await other.client.from('course_members').insert(row)
    expect(await stored('course_members', { id: row.id })).toBeNull()
    expect(await errorCode(owner.client.from('course_members').insert(row))).toBeNull()
    expect(await stored('course_members', { id: row.id })).toMatchObject({ created_by: owner.id })
    await other.client.from('course_members').update({ is_deleted: true }).eq('id', row.id)
    expect(await stored('course_members', { id: row.id })).toMatchObject({ is_deleted: false })
    await owner.client.from('course_members').update({ is_deleted: true }).eq('id', row.id)
    expect(await stored('course_members', { id: row.id })).toMatchObject({ is_deleted: true, deleted_by: owner.id })
    await owner.client.from('course_members').delete().eq('id', row.id)
    expect(await stored('course_members', { id: row.id })).not.toBeNull()

    const byAdmin = { id: crypto.randomUUID(), course_id: courseId, member_id: other.id }
    expect(await errorCode(admin.client.from('course_members').insert(byAdmin))).toBeNull()
    expect(await errorCode(admin.client.from('course_members').update({ is_deleted: true }).eq('id', byAdmin.id))).toBe(
      null,
    )
    expect(await stored('course_members', { id: byAdmin.id })).toMatchObject({ is_deleted: true, deleted_by: admin.id })
  })

  it('shows a member their own row, and the owner and an admin every live row', async () => {
    const courseId = await newCourse('everyone', 'published')
    const mine = (await stored('course_members', { course_id: courseId, member_id: courseMember.id }))!.id as string
    expect(await sees(courseMember, 'course_members', mine)).toBe(true)
    expect(await sees(other, 'course_members', mine)).toBe(false)
    for (const who of [owner, admin]) expect(await sees(who, 'course_members', mine)).toBe(true)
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

  it('accepts all 24 bundled covers and resolves each to its image', async () => {
    const files = readdirSync('public/course-covers').filter((file) => file.endsWith('.webp'))
    expect(files).toHaveLength(24)
    const drafts = files.map((file) => ({ title: file, cover_preset: file.slice(0, -5) }))
    const { data, error } = await owner.client.from('courses').insert(drafts).select('id, title')
    expect(error).toBeNull()
    const ids = data!.map((course) => course.id)
    const covers = await courseCoverUrls({ member: owner.client, service }, owner.id, ids)
    expect(covers.success && covers.data).toEqual(
      new Map(data!.map((course) => [course.id, '/course-covers/' + course.title])),
    )
  })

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
    expect(await errorCode(owner.client.from('courses').update({ cover_preset: 'palm' }).eq('id', courseId))).toBe(
      '23514',
    )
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

  it('keeps presets when signing uploads fails', async () => {
    const preset = await newCourse('everyone', 'published', false)
    const uploaded = await newCourse('everyone', 'published', false)
    await update('courses', { id: preset }, { cover_preset: 'palm' })
    await update('courses', { id: uploaded }, { cover_file_id: await cover() })
    const sign = vi.spyOn(storage, 'signReads').mockResolvedValueOnce({ success: false, error: 'unavailable' })
    try {
      const result = await courseCoverUrls({ member: other.client, service }, other.id, [preset, uploaded])
      expect(result.success && result.data).toEqual(new Map([[preset, '/course-covers/palm.webp']]))
    } finally {
      sign.mockRestore()
    }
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

it('reserves featuring for admins and cover presets for owners and admins', async () => {
  const id = await newCourse('everyone', 'published', false)
  const change = (who: Caller, patch: Record<string, unknown>) =>
    who.client.from('courses').update(patch).eq('id', id).select('is_featured, cover_preset').single()
  expect((await change(owner, { is_featured: true })).error?.code).toBe('42501')
  expect((await change(admin, { is_featured: true })).data?.is_featured).toBe(true)
  expect((await change(other, { cover_preset: 'falls' })).data).toBeNull()
  expect((await change(admin, { cover_preset: 'palm' })).data?.cover_preset).toBe('palm')
  expect((await change(owner, { cover_preset: 'unknown' })).error?.code).toBe('23514')
  expect((await change(owner, { cover_preset: 'falls' })).data).toEqual({ is_featured: true, cover_preset: 'falls' })
  const deps = { member: other.client, service }
  expect(await courseCoverUrl(deps, other.id, id)).toMatchObject({ data: '/course-covers/falls.webp' })
  const covers = await courseCoverUrls(deps, other.id, [id])
  expect(covers.success && covers.data.get(id)).toBe('/course-covers/falls.webp')
  expect((await change(admin, { is_featured: false })).data?.is_featured).toBe(false)
})
