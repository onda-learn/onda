import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeAll, describe, expect, it } from 'vitest'
import { lessonContext, nextLesson, readCourses, readProgress } from '@/features/learning/services/learner-courses'
import { seed } from '@/supabase/seed'
import {
  callers,
  draftLesson,
  insert,
  lessonTree,
  newCaller,
  publish,
  service,
  update,
  type Callers,
} from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  await seed()
  c = await callers()
})

const titles = (items: { title: string }[]) => items.map((i) => i.title)
const idOf = async (title: string) =>
  (await service.from('lessons').select('id').eq('title', title).single()).data!.id as string

async function course(lessonIds: string[], extra: Record<string, unknown> = {}) {
  const row = { title: `Course ${crypto.randomUUID()}`, status: 'published', audience: 'everyone', ...extra }
  const id = (await insert('courses', row)).id as string
  const lectureId = (await insert('lectures', { course_id: id, title: 'Lecture', position: 1 })).id as string
  for (const [i, lessonId] of lessonIds.entries())
    await insert('lecture_lessons', { lecture_id: lectureId, course_id: id, lesson_id: lessonId, position: i + 1 })
  return id
}

// Every lesson counts as finished except the given ones.
const finishedExcept = (...open: string[]) =>
  new Proxy<Record<string, number>>({}, { get: (_, id) => (open.includes(String(id)) ? 0 : 1e6) })

describe('readCourses (E01-REQ-01.1, 01.2)', () => {
  it('gives the course of a lesson with its lectures and lessons in order, and the loose lessons apart', async () => {
    const lessonIds = [await idOf('Open and closed questions'), await idOf('Questions that open a one-on-one')]
    const r = await readCourses(c.member.client, { lessonIds }, {})
    if (!r.success) throw new Error(r.error)
    const seeded = r.data.courses.find((x) => x.title === 'Asking better questions')!
    expect(titles(seeded.lectures)).toEqual(['Open questions', 'Follow-up questions'])
    expect(titles(seeded.lectures[0]!.lessons)).toEqual(['Open and closed questions'])
    expect(seeded.lectures[0]!.lessons[0]!.activityCount).toBe(4)
    expect(titles(r.data.otherLessons)).toEqual(['Questions that open a one-on-one'])
  })

  it('puts the first published course first, and leaves out the courses that the member may not read', async () => {
    const { lessonId } = await lessonTree({ publishedBy: c.admin.id })
    // Six, since the ids come back in a random order.
    const open: string[] = []
    for (let i = 0; i < 6; i++) open.push(await course([lessonId]))
    const invited = await course([lessonId], { audience: 'invited' })
    const draft = await course([lessonId], { status: 'draft' })
    const r = await readCourses(c.member.client, { courseIds: [invited, draft, open[5]!], lessonIds: [lessonId] }, {})
    expect(r.success && r.data.courses.map((x) => x.id)).toEqual(open)
    expect(r.success && r.data.otherLessons).toEqual([])
  })

  it('gives no shared or draft lesson, loose or placed in a course, to anyone (E11-REQ-15)', async () => {
    const shared = await lessonTree({ authorId: c.member.id, shared: true })
    const draft = await lessonTree({ authorId: c.member.id })
    const courseId = await course([shared.lessonId])
    for (const who of [c.member, c.other, c.admin])
      expect(
        await readCourses(who.client, { courseIds: [courseId], lessonIds: [shared.lessonId, draft.lessonId] }, {}),
      ).toEqual({ success: true, data: { courses: [], otherLessons: [] } })
  })
})

describe('nextLesson', () => {
  it('starts a new learner at an unfinished lesson, and moves on once it is finished', async () => {
    const who = await newCaller()
    const none = { courses: [], otherLessons: [] }
    const first = await nextLesson(who.client, none, null, {})
    if (!first.success || !first.data.target) throw new Error('a lesson expected')
    expect(first.data).toMatchObject({ hasLessons: true, target: { completed: 0 } })
    const { id, activityCount } = first.data.target
    const second = await nextLesson(who.client, none, null, { [id]: activityCount })
    if (!second.success || !second.data.target) throw new Error('another lesson expected')
    expect(second.data.target.id).not.toBe(id)
  })

  it('reads on past finished courses and lessons to the last open one, a lesson in a course first', async () => {
    const finished = await lessonTree({ publishedBy: c.admin.id })
    const placed = await lessonTree({ publishedBy: c.admin.id })
    const loose = await lessonTree({ publishedBy: c.admin.id })
    await update('lessons', { id: loose.lessonId }, { title: 'zz last' })
    // One page of finished courses and part of the next, then the one with an open lesson.
    const courseIds: string[] = []
    for (let i = 0; i < 25; i++) courseIds.push(await course([finished.lessonId]))
    courseIds.push(await course([placed.lessonId]))
    // One page of finished lessons before the open one.
    const filler = await Promise.all(Array.from({ length: 100 }, () => draftLesson({ title: 'aa finished' })))
    const steps = filler.map((lesson_id) => ({ lesson_id, kind: 'quiz', position: 1, content: {} }))
    expect((await service.from('lesson_activities').insert(steps)).error).toBeNull()
    await Promise.all(filler.map((id) => publish(id, c.admin.id)))

    // The database holds other rows, so the client sees only the courses and lessons of this test.
    const own: Record<string, string[]> = {
      courses: courseIds,
      lessons: [finished.lessonId, ...filler, placed.lessonId, loose.lessonId],
    }
    const client = {
      from: (table: string) => ({
        select: (columns: string) => {
          const query = c.member.client.from(table).select(columns)
          return own[table] ? query.in('id', own[table]) : query
        },
      }),
    } as unknown as SupabaseClient
    const next = async (...open: string[]) => {
      const r = await nextLesson(client, { courses: [], otherLessons: [] }, null, finishedExcept(...open))
      return r.success ? { id: r.data.target?.id, hasLessons: r.data.hasLessons } : r.error
    }
    expect(await next(placed.lessonId, loose.lessonId)).toEqual({ id: placed.lessonId, hasLessons: true })
    expect(await next(loose.lessonId)).toEqual({ id: loose.lessonId, hasLessons: true })
    expect(await next()).toEqual({ id: undefined, hasLessons: true })
    own.courses = own.lessons = [crypto.randomUUID()]
    expect(await next()).toEqual({ id: undefined, hasLessons: false })
  })
})

it('counts the live steps, and remembers when a lesson was last learned by a retired one too', async () => {
  const who = await newCaller()
  const t = await lessonTree({ publishedBy: c.admin.id })
  for (const activity_id of [t.videoId, t.quizId])
    await insert('activity_progress', { member_id: who.id, activity_id, lesson_id: t.lessonId })
  await update('lesson_activities', { id: t.quizId }, { retired_at: new Date().toISOString() })
  const r = await readProgress(who.client, who.id)
  if (!r.success) throw new Error(r.error)
  expect(r.data.completed).toEqual({ [t.lessonId]: 1 })
  const newest = await service
    .from('activity_progress')
    .select('created_at')
    .eq('activity_id', t.quizId)
    .eq('member_id', who.id)
    .single()
  expect(r.data.learned).toEqual(new Map([[t.lessonId, newest.data!.created_at]]))
})

it('gives the summary every course of the lesson and the next stop of the first', async () => {
  const who = await newCaller()
  const [a, b] = [await lessonTree({ publishedBy: c.admin.id }), await lessonTree({ publishedBy: c.admin.id })]
  const first = await course([a.lessonId, b.lessonId])
  const second = await course([a.lessonId])
  for (const activity_id of [a.videoId, a.quizId])
    await insert('activity_progress', { member_id: who.id, activity_id, lesson_id: a.lessonId })
  const r = await lessonContext(who.client, who.id, a.lessonId)
  if (!r.success) throw new Error(r.error)
  expect(r.data.courses.map((x) => [x.id, x.done, x.total])).toEqual([
    [first, 1, 2],
    [second, 1, 1],
  ])
  expect(r.data).toMatchObject({ hasLessons: true, target: { id: b.lessonId } })
})

it('leaves optional steps out of both counts, and keeps them in when a lesson was last learned', async () => {
  const who = await newCaller()
  const t = await lessonTree({ publishedBy: c.admin.id })
  await update('lesson_activities', { id: t.quizId }, { is_optional: true })
  await insert('activity_progress', { member_id: who.id, activity_id: t.quizId, lesson_id: t.lessonId })
  const progress = await readProgress(who.client, who.id)
  if (!progress.success) throw new Error(progress.error)
  expect(progress.data.completed).toEqual({ [t.lessonId]: 0 })
  expect([...progress.data.learned.keys()]).toEqual([t.lessonId])
  const list = await readCourses(who.client, { lessonIds: [t.lessonId] }, progress.data.completed)
  expect(list.success && list.data.otherLessons).toMatchObject([{ activityCount: 1, completed: 0, done: false }])
  // Every step optional: the lesson stays listed, with nothing to count.
  await update('lesson_activities', { id: t.videoId }, { is_optional: true })
  const empty = await readCourses(who.client, { lessonIds: [t.lessonId] }, {})
  expect(empty.success && empty.data.otherLessons).toMatchObject([{ activityCount: 0, done: false }])
})
