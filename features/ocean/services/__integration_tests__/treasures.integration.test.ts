import postgres from 'postgres'
import { localStack } from '@/tests/support/stack'
import { expect, it } from 'vitest'
import { insert, lessonTree, newCaller, publish, service, setMember, stored, update } from '@/tests/support/onda-db'

it('reserves each shared finish, protects hidden courses and opens only the caller’s item once', async () => {
  const learner = await newCaller()
  const admin = await newCaller({ is_admin: true })
  const tree = await lessonTree()
  await publish(tree.lessonId, admin.id)
  async function course(status = 'published', audience = 'everyone', empty = false) {
    const id = (await insert('courses', { title: 'Voyage', status, audience, has_final_quiz: false })).id as string
    if (!empty) {
      const lecture = await insert('lectures', { title: 'Island', course_id: id, position: 1 })
      await insert('lecture_lessons', { lecture_id: lecture.id, course_id: id, lesson_id: tree.lessonId, position: 1 })
    }
    return id
  }
  const [first, second] = await Promise.all([
    course(),
    course(),
    course('published', 'invited'),
    course('draft'),
    course('published', 'everyone', true),
  ])
  const progress = (activity_id: string) =>
    insert('activity_progress', { activity_id, lesson_id: tree.lessonId, member_id: learner.id })
  const key = { member_id: learner.id, course_id: first }
  const list = () => learner.client.rpc('my_course_treasures')
  const hidden = await course()
  await update('courses', { id: hidden }, { is_deleted: true })
  await progress(tree.videoId)
  expect((await list()).data).toEqual([])
  expect((await learner.client.from('course_treasures').insert({ ...key, item: 1, cycle: 1 })).error).toBeTruthy()
  await progress(tree.quizId)
  const row = await stored('course_treasures', key)
  expect(row?.opened_at).toBeNull()
  const rows = (await list()).data
  expect(rows.every((entry: { item: number | null }) => entry.item === null)).toBe(true)
  expect((await learner.client.rpc('my_course_treasures', { p_lesson: tree.lessonId })).data).toEqual(rows)
  expect((await learner.client.from('course_treasures').select('id').eq('id', row!.id)).data).toHaveLength(1)
  expect((await learner.client.from('course_treasures').update({ item: 2 }).eq('id', row!.id)).error).toBeTruthy()
  expect(rows.map((r: { course_id: string }) => r.course_id).sort()).toEqual([first, second].sort())
  expect((await admin.client.from('course_treasures').select('id').eq('id', row!.id)).data).toEqual([])
  expect((await admin.client.rpc('open_course_treasure', { p_id: row!.id })).data).toBeNull()
  expect((await stored('course_treasures', key))?.opened_at).toBeNull()
  const open = () => learner.client.rpc('open_course_treasure', { p_id: row!.id })
  const attempts = await Promise.all([open(), open(), open()])
  expect(attempts.map((r) => r.data)).toEqual(Array(3).fill(row!.item))
  const opened = await stored('course_treasures', key)
  expect(opened?.opened_at).toBeTruthy()
  await update('courses', { id: first }, { audience: 'invited' })
  expect((await list()).data).toContainEqual(
    expect.objectContaining({
      id: row!.id,
      course_id: null,
      title: null,
      item: row!.item,
      created_at: row!.created_at,
    }),
  )
  expect((await open()).data).toBe(row!.item)
  expect(await stored('course_treasures', key)).toEqual(opened)
  const unopened = await stored('course_treasures', { ...key, course_id: second })
  await update('courses', { id: second }, { is_deleted: true })
  expect((await learner.client.rpc('open_course_treasure', { p_id: unopened!.id })).data).toBe(unopened!.item)
  expect((await list()).data).toContainEqual(
    expect.objectContaining({ id: unopened!.id, title: null, course_id: null, item: unopened!.item }),
  )
  await setMember(learner.id, { status: 'suspended' })
  expect((await open()).data).toBeNull()
  expect((await list()).data).toEqual([])
})

it('recovers earlier completions concurrently without repeats until the next cycle', async () => {
  const learner = await newCaller()
  const tree = await lessonTree()
  await publish(tree.lessonId, (await newCaller({ is_admin: true })).id)
  for (const activity_id of [tree.videoId, tree.quizId])
    await insert('activity_progress', { activity_id, lesson_id: tree.lessonId, member_id: learner.id })
  const courses = Array.from({ length: 37 }, () => ({
    id: crypto.randomUUID(),
    title: 'Voyage',
    status: 'published',
    audience: 'everyone',
  }))
  const lectures = courses.map((c) => ({ id: crypto.randomUUID(), course_id: c.id, title: 'Island', position: 1 }))
  expect((await service.from('courses').insert(courses)).error).toBeNull()
  expect((await service.from('lectures').insert(lectures)).error).toBeNull()
  expect(
    (
      await service
        .from('lecture_lessons')
        .insert(
          lectures.map((l) => ({ lecture_id: l.id, course_id: l.course_id, lesson_id: tree.lessonId, position: 1 })),
        )
    ).error,
  ).toBeNull()
  const results = await Promise.all([
    learner.client.rpc('my_course_treasures'),
    learner.client.rpc('my_course_treasures'),
  ])
  for (const result of results) expect(result.data).toHaveLength(37)
  const { data } = await service.from('course_treasures').select('cycle,item').eq('member_id', learner.id)
  expect(new Set(data!.filter((r) => r.cycle === 1).map((r) => r.item)).size).toBe(36)
  expect(data!.filter((r) => r.cycle === 2)).toHaveLength(1)
})

it('reserves on stop removal, publication and joining before access can disappear', async () => {
  const learner = await newCaller()
  const admin = await newCaller({ is_admin: true })
  const done = await lessonTree()
  const unfinished = await lessonTree()
  for (const tree of [done, unfinished]) await publish(tree.lessonId, admin.id)
  for (const activity_id of [done.videoId, done.quizId])
    await insert('activity_progress', { activity_id, lesson_id: done.lessonId, member_id: learner.id })

  for (const change of ['remove', 'publish', 'join']) {
    const course = await insert('courses', {
      title: 'Archipelago',
      status: change === 'publish' ? 'draft' : 'published',
      audience: change === 'join' ? 'invited' : 'everyone',
    })
    const key = { course_id: course.id, member_id: learner.id }
    const lecture = await insert('lectures', { title: 'Island', course_id: course.id, position: 1 })
    const placement = { lecture_id: lecture.id, course_id: course.id }
    if (change === 'remove')
      await insert('lecture_lessons', { ...placement, lesson_id: unfinished.lessonId, position: 2 })
    await insert('lecture_lessons', { ...placement, lesson_id: done.lessonId, position: 1 })
    expect(await stored('course_treasures', key)).toBeNull()
    if (change === 'remove') {
      const result = await service
        .from('lecture_lessons')
        .delete()
        .match({ ...placement, lesson_id: unfinished.lessonId })
      expect(result.error).toBeNull()
    } else if (change === 'publish') await update('courses', { id: course.id }, { status: 'published' })
    else await insert('course_members', key)
    await update('courses', { id: course.id }, { status: 'unpublished' })
    const award = await stored('course_treasures', key)
    expect(award?.opened_at, change).toBeNull()
    expect((await learner.client.rpc('my_course_treasures')).data).toContainEqual(
      expect.objectContaining({ id: award!.id, course_id: null, title: null }),
    )
  }
})

it('keeps progress after an award timeout and ignores transient completion inside a map edit', async () => {
  const learner = await newCaller()
  const admin = await newCaller({ is_admin: true })
  const lesson = await lessonTree()
  const other = await lessonTree()
  for (const tree of [lesson, other]) await publish(tree.lessonId, admin.id)
  const course = await insert('courses', { status: 'published', audience: 'everyone', title: 'Sea' })
  const key = { member_id: learner.id, course_id: course.id }
  const lecture = await insert('lectures', { course_id: course.id, title: 'Island', position: 1 })
  const placement = { lecture_id: lecture.id, course_id: course.id }
  await insert('lecture_lessons', { ...placement, lesson_id: lesson.lessonId, position: 1 })
  await insert('activity_progress', { member_id: learner.id, lesson_id: lesson.lessonId, activity_id: lesson.videoId })
  const sql = postgres(localStack().dbUrl, { max: 2 })
  try {
    await sql.begin(async (blocker) => {
      await blocker`select id from public.members where id = ${learner.id} for no key update`
      await sql.begin(async (tx) => {
        await tx`insert into public.activity_progress (member_id, lesson_id, activity_id)
          values (${learner.id}, ${lesson.lessonId}, ${lesson.quizId})`
        await tx`set local statement_timeout = '250ms'`
        await tx`set constraints course_treasures_after_progress immediate`
      })
    })
    expect(await stored('activity_progress', { member_id: learner.id, activity_id: lesson.quizId })).toBeTruthy()
    expect(await stored('course_treasures', key)).toBeNull()
    await insert('lecture_lessons', { ...placement, lesson_id: other.lessonId, position: 2 })
    await sql.begin(async (tx) => {
      await tx`delete from public.lecture_lessons where course_id = ${String(course.id)} and position = 2`
      await tx`insert into public.lecture_lessons (lecture_id, course_id, lesson_id, position)
        values (${String(lecture.id)}, ${String(course.id)}, ${other.lessonId}, 2)`
    })
    expect((await learner.client.rpc('my_course_treasures')).data).toEqual([])
  } finally {
    await sql.end()
  }
})

it('shows stored treasures while the learner row is locked, whether or not another one is due', async () => {
  const learner = await newCaller()
  const tree = await lessonTree()
  await publish(tree.lessonId, (await newCaller({ is_admin: true })).id)
  for (const activity_id of [tree.videoId, tree.quizId])
    await insert('activity_progress', { activity_id, lesson_id: tree.lessonId, member_id: learner.id })
  const finish = async () => {
    const course = await insert('courses', { title: 'Sea', status: 'published', audience: 'everyone' })
    const lecture = await insert('lectures', { title: 'Island', course_id: course.id, position: 1 })
    await insert('lecture_lessons', {
      lecture_id: lecture.id,
      course_id: course.id,
      lesson_id: tree.lessonId,
      position: 1,
    })
    return { member_id: learner.id, course_id: course.id }
  }
  await finish()
  const due = await finish()
  const sql = postgres(localStack().dbUrl, { max: 2 })
  const listed = () =>
    sql.begin(async (blocker) => {
      await blocker`select id from public.members where id = ${learner.id} for no key update`
      return sql.begin(async (tx) => {
        await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: learner.id, role: 'authenticated' })}, true)`
        await tx`set local role authenticated`
        await tx`set local lock_timeout = '250ms'`
        return tx`select id from public.my_course_treasures()`
      })
    })
  try {
    expect(await listed()).toHaveLength(2)
    expect((await service.from('course_treasures').delete().match(due)).error).toBeNull()
    expect(await listed()).toHaveLength(1)
    expect((await learner.client.rpc('my_course_treasures')).data).toHaveLength(2)
  } finally {
    await sql.end()
  }
})

it('reserves a treasure with an optional step open, and none for the optional step alone', async () => {
  const [done, peeked, admin] = await Promise.all([newCaller(), newCaller(), newCaller({ is_admin: true })])
  const tree = await lessonTree()
  await update('lesson_activities', { id: tree.quizId }, { is_optional: true })
  await publish(tree.lessonId, admin.id)
  const course = (await insert('courses', { title: 'Voyage', status: 'published', audience: 'everyone' })).id as string
  const lecture = await insert('lectures', { title: 'Island', course_id: course, position: 1 })
  await insert('lecture_lessons', { lecture_id: lecture.id, course_id: course, lesson_id: tree.lessonId, position: 1 })
  for (const [member_id, activity_id] of [
    [done.id, tree.videoId],
    [peeked.id, tree.quizId],
  ])
    await insert('activity_progress', { member_id, activity_id, lesson_id: tree.lessonId })
  expect(await stored('course_treasures', { member_id: done.id, course_id: course })).not.toBeNull()
  expect(await stored('course_treasures', { member_id: peeked.id, course_id: course })).toBeNull()
})
