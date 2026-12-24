import { beforeAll, describe, expect, it } from 'vitest'
import {
  callers,
  canRead,
  draftLesson,
  insert,
  lessonTree,
  newCaller,
  update,
  type Caller,
  type Callers,
  type Row,
  type Tree,
} from '@/tests/support/onda-db'

let c: Callers
let learners: Caller[]
beforeAll(async () => {
  c = await callers()
  learners = await Promise.all(Array.from({ length: 6 }, () => newCaller()))
})

// In these tests `member` wrote the lessons and owns the courses, and `other` is neither.
const rpc = async (who: Caller, fn: string, args: Row) => {
  const { data, error } = await who.client.rpc(fn, args)
  return { row: data?.[0] as Row | undefined, rows: data?.length ?? 0, code: error?.code ?? null }
}
const lessonCounts = (who: Caller, id: string) => rpc(who, 'lesson_learning_counts', { p_lesson: id })
const courseCounts = (who: Caller, id: string) => rpc(who, 'course_learning_counts', { p_course: id })

const lesson = () => lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })
const complete = async (who: Caller, t: Tree, activities = [t.videoId, t.quizId]) => {
  for (const activity_id of activities)
    await insert('activity_progress', { member_id: who.id, activity_id, lesson_id: t.lessonId })
}
// The first `finished` learners finish the lesson, the rest only watch its Video.
const learn = (t: Tree, started: number, finished = 0) =>
  Promise.all(learners.slice(0, started).map((l, i) => complete(l, t, i < finished ? undefined : [t.videoId])))

async function course(lessonIds: string[], extra: Row = {}) {
  const id = (await insert('courses', { title: 'Course', created_by: c.member.id, ...extra })).id as string
  const lectureId = (await insert('lectures', { course_id: id, title: 'Stage', position: 1 })).id as string
  for (const [i, lesson_id] of lessonIds.entries())
    await insert('lecture_lessons', { lecture_id: lectureId, course_id: id, lesson_id, position: i + 1 })
  return id
}
const invite = (courseId: string, who: Caller[], extra: Row = {}) =>
  Promise.all(who.map((w) => insert('course_members', { course_id: courseId, member_id: w.id, ...extra })))

describe('lesson_learning_counts', () => {
  it('counts for the author and an admin, started apart from finished, and hides under 5', async () => {
    const t = await lesson()
    await learn(t, 4, 4)
    for (const who of [c.member, c.admin])
      expect(await lessonCounts(who, t.lessonId)).toEqual({
        row: { started: null, finished: null, hidden: true },
        rows: 1,
        code: null,
      })
    await complete(learners[4]!, t, [t.videoId])
    for (const who of [c.member, c.admin])
      expect((await lessonCounts(who, t.lessonId)).row).toEqual({ started: 5, finished: 4, hidden: false })
  })

  it('still counts a suspended and a removed member', async () => {
    const t = await lesson()
    await learn(t, 3, 3)
    await complete(c.suspended, t)
    await complete(c.removed, t)
    expect((await lessonCounts(c.member, t.lessonId)).row).toEqual({ started: 5, finished: 5, hidden: false })
  })

  it('answers for any status', async () => {
    const id = await draftLesson({ created_by: c.member.id })
    expect((await lessonCounts(c.member, id)).row).toEqual({ started: null, finished: null, hidden: true })
  })

  it('refuses another member, an inactive one and anon', async () => {
    const { lessonId } = await lesson()
    for (const who of [c.other, c.suspended, c.removed]) expect((await lessonCounts(who, lessonId)).code).toBe('ON022')
    expect((await lessonCounts(c.anon, lessonId)).code).not.toBeNull()
  })

  it('does not find a missing or deleted lesson', async () => {
    const deleted = await lessonTree({ authorId: c.member.id, deleted: true })
    for (const id of [deleted.lessonId, crypto.randomUUID()])
      expect((await lessonCounts(c.admin, id)).code).toBe('ON020')
  })
})

describe('course_learning_counts', () => {
  it('never counts an invited course, so removing a member reveals nothing, and keeps the list size', async () => {
    const t = await lesson()
    await learn(t, 6, 3)
    const id = await course([t.lessonId])
    await invite(id, learners)
    for (const who of [c.member, c.admin])
      expect((await courseCounts(who, id)).row).toEqual({ members: 6, started: null, finished: null, hidden: true })
    await update('course_members', { course_id: id, member_id: learners[0]!.id }, { is_deleted: true })
    for (const who of [c.member, c.admin])
      expect((await courseCounts(who, id)).row).toEqual({ members: 5, started: null, finished: null, hidden: true })
  })

  it('counts every member for everyone, and finished only for every stop', async () => {
    const [first, second] = [await lesson(), await lesson()]
    const shared = await lessonTree({ authorId: c.member.id, shared: true })
    await learn(first, 5, 5)
    await Promise.all(learners.slice(0, 2).map((l) => complete(l, second)))
    // A shared lesson is no stop: learning it neither starts nor blocks the course.
    await complete(learners[5]!, shared)
    const id = await course([first.lessonId, second.lessonId, shared.lessonId], { audience: 'everyone' })
    const counts = { members: null, started: 5, finished: 2, hidden: false }
    expect((await courseCounts(c.member, id)).row).toEqual(counts)
    // The owner's list chooses nobody who is counted.
    await invite(id, [learners[0]!, learners[5]!])
    expect((await courseCounts(c.member, id)).row).toEqual(counts)
    await update('course_members', { course_id: id, member_id: learners[0]!.id }, { is_deleted: true })
    expect((await courseCounts(c.member, id)).row).toEqual(counts)
  })

  it('is finished by nobody when a stop has no activity, and hides a course with no stop', async () => {
    const t = await lesson()
    await learn(t, 5, 5)
    const empty = await draftLesson({ created_by: c.member.id })
    await update(
      'lessons',
      { id: empty },
      { status: 'published', published_at: new Date().toISOString(), published_by: c.admin.id },
    )
    const id = await course([t.lessonId, empty], { audience: 'everyone' })
    expect((await courseCounts(c.member, id)).row).toEqual({ members: null, started: 5, finished: 0, hidden: false })
    const bare = await course([], { audience: 'everyone' })
    expect((await courseCounts(c.member, bare)).row).toEqual({
      members: null,
      started: null,
      finished: null,
      hidden: true,
    })
  })

  it('refuses a member who is not the owner, an inactive one and anon', async () => {
    const id = await course([])
    for (const who of [c.other, c.suspended, c.removed]) expect((await courseCounts(who, id)).code).toBe('ON022')
    expect((await courseCounts(c.anon, id)).code).not.toBeNull()
  })

  it('does not find a missing or deleted course', async () => {
    const deleted = await course([], { is_deleted: true })
    for (const id of [deleted, crypto.randomUUID()]) expect((await courseCounts(c.admin, id)).code).toBe('ON030')
  })
})

const lessonRows = async (who: Caller, id: string) => {
  const { data, error } = await who.client.rpc('course_lesson_counts', { p_course: id })
  const rows = (data ?? []) as { lesson_id: string; finished: number | null; hidden: boolean }[]
  return {
    byLesson: Object.fromEntries(rows.map((r) => [r.lesson_id, [r.finished, r.hidden]])),
    code: error?.code ?? null,
  }
}

describe('course_lesson_counts', () => {
  it('gives the owner and an admin each stop, and hides every stop while the course has under 5 starters', async () => {
    const [first, second] = [await lesson(), await lesson()]
    await learn(first, 4, 3)
    await Promise.all(learners.slice(0, 1).map((l) => complete(l, second)))
    const id = await course([first.lessonId, second.lessonId], { audience: 'everyone' })
    for (const who of [c.member, c.admin])
      expect(await lessonRows(who, id)).toEqual({
        byLesson: { [first.lessonId]: [null, true], [second.lessonId]: [null, true] },
        code: null,
      })
    await complete(learners[4]!, first, [first.videoId])
    for (const who of [c.member, c.admin])
      expect(await lessonRows(who, id)).toEqual({
        byLesson: { [first.lessonId]: [3, false], [second.lessonId]: [1, false] },
        code: null,
      })
  })

  it('hides every stop of an invited course, however many started', async () => {
    const t = await lesson()
    await learn(t, 6, 6)
    const id = await course([t.lessonId])
    await invite(id, learners)
    for (const who of [c.member, c.admin])
      expect((await lessonRows(who, id)).byLesson).toEqual({ [t.lessonId]: [null, true] })
  })

  it('has no row for a course with no stop', async () => {
    const id = await course([])
    expect(await lessonRows(c.member, id)).toEqual({ byLesson: {}, code: null })
  })

  it('refuses a member who is not the owner, an inactive one, anon, and a course that is not there', async () => {
    const id = await course([])
    for (const who of [c.other, c.suspended, c.removed]) expect((await lessonRows(who, id)).code).toBe('ON022')
    expect((await lessonRows(c.anon, id)).code).not.toBeNull()
    expect((await lessonRows(c.admin, crypto.randomUUID())).code).toBe('ON030')
  })
})

describe('privacy', () => {
  it('shows no learning row of another member to the author, the course owner or an admin', async () => {
    const t = await lesson()
    const learner = learners[0]!
    await complete(learner, t)
    await insert('question_attempts', {
      id: crypto.randomUUID(),
      member_id: learner.id,
      question_id: t.questionId,
      lesson_id: t.lessonId,
      response: { choice_id: crypto.randomUUID() },
      is_correct: true,
    })
    // `other` owns the course here, so author and owner are two people.
    await course([t.lessonId], { created_by: c.other.id, audience: 'everyone' })
    for (const table of ['activity_progress', 'question_attempts']) {
      const key = { member_id: learner.id, lesson_id: t.lessonId }
      expect(await canRead(learner, table, key)).toBe(true)
      for (const who of [c.member, c.other, c.admin]) expect(await canRead(who, table, key)).toBe(false)
    }
  })
})
