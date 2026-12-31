import { beforeAll, describe, expect, it, vi } from 'vitest'
import { listCoursesPage, listLessonsPage, type CourseCursor } from '@/features/learning/services/list-pages'
import { storeObject } from '@/server/privileged/storage'
import { callers, draftLesson, insert, publish, service, share, update, type Callers } from '@/tests/support/onda-db'

// Covers are signed with the test stack's service client.
vi.mock('@/server/privileged/course-covers-server', async () => {
  const { courseCoverUrls } = await import('@/server/privileged/course-covers')
  const { service } = await import('@/tests/support/onda-db')
  return {
    coverUrlsOfCourses: (member: never, memberId: string, ids: string[]) =>
      courseCoverUrls({ member, service }, memberId, ids),
  }
})

let c: Callers
beforeAll(async () => {
  c = await callers()
})

// The database holds other rows, so each case searches a token of its own.
const token = () => `t${crypto.randomUUID().replaceAll('-', '')}`

async function lesson(title: string, steps = 0) {
  const id = await draftLesson({ title })
  const activities: string[] = []
  for (let position = 1; position <= steps; position++)
    activities.push(
      (await insert('lesson_activities', { lesson_id: id, kind: 'quiz', position, content: {} })).id as string,
    )
  await publish(id, c.admin.id)
  return { id, activities }
}

async function course(title: string, lessonIds: string[], extra: Record<string, unknown> = {}) {
  const id = (await insert('courses', { title, status: 'published', audience: 'everyone', ...extra })).id as string
  const lectureId = (await insert('lectures', { course_id: id, title: 'Lecture', position: 1 })).id as string
  for (const [i, lessonId] of lessonIds.entries())
    await insert('lecture_lessons', { lecture_id: lectureId, course_id: id, lesson_id: lessonId, position: i + 1 })
  return id
}

const done = (lessonId: string, activityId: string) =>
  insert('activity_progress', { member_id: c.member.id, lesson_id: lessonId, activity_id: activityId })

async function lessons(search: string, limit?: number, who = c.member) {
  const r = await listLessonsPage(who.client, who.id, { search, after: null, limit })
  if (!r.success) throw new Error(r.error)
  return r.data
}

async function courses(search: string, after: CourseCursor | null = null, limit?: number, who = c.member) {
  const r = await listCoursesPage(who.client, who.id, { search, after, limit })
  if (!r.success) throw new Error(r.error)
  return r.data
}

describe('listLessonsPage', () => {
  it('pages by title, ignoring case and accents, and loses no row between equal titles', async () => {
    const t = token()
    // Rows 29 to 31 hold one title, so the first page ends inside them.
    const names = [
      'apple',
      'Äpple b',
      'APPLE c',
      ...Array.from({ length: 25 }, (_, i) => `b${String(i).padStart(2, '0')}`),
      'Same',
      'same',
      'SAME',
      'Zed',
      'Émile',
      'Zulu',
      'zz',
    ]
    expect(names).toHaveLength(35)
    const made = await Promise.all(names.map(async (n) => ({ n, id: (await lesson(`${n} ${t}`)).id })))

    const first = await lessons(t)
    expect(first.items).toHaveLength(30)
    expect(first.next).toEqual({ title: first.items[29]!.title, id: first.items[29]!.id })
    const second = await listLessonsPage(c.member.client, c.member.id, { search: t, after: first.next })
    if (!second.success) throw new Error(second.error)
    expect(second.data.items).toHaveLength(5)
    expect(second.data.next).toBeNull()

    const all = [...first.items, ...second.data.items]
    expect(new Set(all.map((l) => l.id))).toEqual(new Set(made.map((m) => m.id)))
    const order = all.map((l) => l.title.replace(` ${t}`, '').toLowerCase())
    expect(order.slice(0, 4)).toEqual(['äpple b', 'apple c', 'apple', 'b00'])
    expect(order.slice(28, 35)).toEqual(['émile', 'same', 'same', 'same', 'zed', 'zulu', 'zz'])

    expect((await lessons(t, 35)).items).toHaveLength(35)
    expect((await lessons(t, 35)).next).toBeNull()
  })

  it('finds accented text without accents and takes % and _ literally', async () => {
    const t = token()
    const { id } = await lesson(`${t} Phản hồi`)
    const percent = await lesson(`${t} 50%`)
    const underscore = await lesson(`${t} a_b`)
    expect((await lessons(`${t} phan hoi`)).items.map((l) => l.id)).toEqual([id])
    expect((await lessons(`${t} 50%`)).items.map((l) => l.id)).toEqual([percent.id])
    expect((await lessons(`${t} a_b`)).items.map((l) => l.id)).toEqual([underscore.id])
    expect((await lessons(`${t} %`)).items).toEqual([])
    expect((await lessons(`${t} _`)).items).toEqual([])
  })

  it('names only readable courses and counts the live steps, without drafts and shared lessons', async () => {
    const t = token()
    const both = await lesson(`${t} a`, 2)
    const loose = await lesson(`${t} b`, 1)
    const hiddenOnly = await lesson(`${t} c`)
    await draftLesson({ title: `${t} draft` })
    await share(await draftLesson({ title: `${t} shared`, created_by: c.member.id }))
    const beta = await course(`Beta ${t}`, [both.id])
    const alpha = await course(`Alpha ${t}`, [both.id])
    await course(`Draft ${t}`, [both.id, hiddenOnly.id], { status: 'draft' })
    // Published, but only its members may know it.
    await course(`Invited ${t}`, [both.id, hiddenOnly.id], { audience: 'invited' })
    await done(both.id, both.activities[0]!)
    await done(both.id, both.activities[1]!)
    await done(loose.id, loose.activities[0]!)
    // A retired step keeps its progress row and counts no more.
    await update('lesson_activities', { id: both.activities[1]! }, { retired_at: new Date().toISOString() })

    const items = (await lessons(t)).items
    expect(items.map((l) => l.id)).toEqual([both.id, loose.id, hiddenOnly.id])
    expect(items[0]).toEqual({
      id: both.id,
      title: `${t} a`,
      href: `/lessons/${both.id}`,
      activityCount: 1,
      completed: 1,
      done: true,
      courses: [
        { id: alpha, title: `Alpha ${t}`, href: `/courses/${alpha}` },
        { id: beta, title: `Beta ${t}`, href: `/courses/${beta}` },
      ],
    })
    expect(items[1]).toMatchObject({ done: true, completed: 1, courses: [] })
    expect(items[2]).toMatchObject({ done: false, completed: 0, activityCount: 0, courses: [] })
  })
})

describe('listCoursesPage', () => {
  it('pages 26 courses: featured, not started, in progress, finished, then newest first', async () => {
    const t = token()
    const plain = await lesson(`Plain ${t}`, 1)
    const half = await lesson(`Half ${t}`, 2)
    const full = await lesson(`Full ${t}`, 1)
    await done(half.id, half.activities[0]!)
    await done(full.id, full.activities[0]!)
    // Created one by one, oldest first: each gets its own publication time.
    const finished = await course(`Finished ${t}`, [full.id])
    const started = await course(`Started ${t}`, [half.id, full.id])
    const featured = await course(`Featured ${t}`, [plain.id])
    await update('courses', { id: featured }, { is_featured: true })
    const rest: string[] = []
    for (let i = 0; i < 23; i++) rest.unshift(await course(`Course ${i} ${t}`, [plain.id]))
    await course(`Empty ${t}`, [])
    await course(`Only draft ${t}`, [await draftLesson({ title: `Draft ${t}` })])

    const first = await courses(t)
    expect(first.items).toHaveLength(24)
    const second = await courses(t, first.next)
    expect(second.items).toHaveLength(2)
    expect(second.next).toBeNull()
    const all = [...first.items, ...second.items]
    expect(all.map((x) => x.id)).toEqual([featured, ...rest, started, finished])
    expect(all[0]).toEqual({
      id: featured,
      title: `Featured ${t}`,
      theme: 'space',
      cover: undefined,
      started: false,
      done: 0,
      total: 1,
      href: `/courses/${featured}`,
    })
    expect(all[24]).toMatchObject({ started: true, done: 1, total: 2 })
    expect(all[25]).toMatchObject({ started: true, done: 1, total: 1 })
    expect((await courses(t, null, 26)).items).toHaveLength(26)

    // Two courses of one statement share their publication time, so the title decides.
    const twins = await service
      .from('courses')
      .insert(['Twin b', 'Twin a'].map((n) => ({ title: `${n} ${t}`, status: 'published', audience: 'everyone' })))
      .select('id, title, published_at')
      .order('title')
    if (twins.error) throw twins.error
    expect(twins.data[0]!.published_at).toBe(twins.data[1]!.published_at)
    for (const { id } of twins.data) {
      const lectureId = (await insert('lectures', { course_id: id, title: 'Lecture', position: 1 })).id as string
      await insert('lecture_lessons', { lecture_id: lectureId, course_id: id, lesson_id: plain.id, position: 1 })
    }
    // Pages of one row put a boundary after every course.
    const walked: string[] = []
    let after: CourseCursor | null = null
    do {
      const step: Awaited<ReturnType<typeof courses>> = await courses(t, after, 1)
      walked.push(...step.items.map((x) => x.id))
      after = step.next
    } while (after)
    expect(walked).toEqual([featured, ...twins.data.map((x) => x.id), ...rest, started, finished])
  })

  it('shows an invited course to its member only, with an uploaded or preset cover', async () => {
    const t = token()
    const { id: lessonId } = await lesson(`Plain ${t}`)
    const png = Uint8Array.from(
      atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='),
      (ch) => ch.charCodeAt(0),
    )
    const fileId = (
      await insert('files', {
        purpose: 'course_cover',
        filename: 'c.png',
        media_type: 'image/png',
        size_bytes: png.length,
        status: 'verified',
        verified_at: new Date().toISOString(),
      })
    ).id as string
    expect((await storeObject(service, { id: fileId, purpose: 'course_cover' }, png, 'image/png')).success).toBe(true)
    const uploaded = await course(`Uploaded ${t}`, [lessonId], { cover_file_id: fileId })
    const preset = await course(`Preset ${t}`, [lessonId], { cover_preset: 'palm', audience: 'invited' })
    await insert('course_members', { course_id: preset, member_id: c.member.id })

    const mine = (await courses(t)).items
    expect(mine.map((x) => x.id)).toEqual([preset, uploaded])
    expect(mine[0]!.cover).toBe('/course-covers/palm.webp')
    expect(mine[1]!.cover).toContain(`/course-covers/${fileId}`)
    expect((await courses(t, null, undefined, c.other)).items.map((x) => x.id)).toEqual([uploaded])
  })
})

describe('the page requests', () => {
  it('refuse a malformed request', async () => {
    const cursor = { group: 0, order: 0, title: '', id: crypto.randomUUID() }
    const bad = [
      { search: 'x'.repeat(201), after: null },
      { search: '', after: null, limit: 0 },
      { search: '', after: null, limit: 301 },
      { search: '', after: null, limit: 1.5 },
    ]
    for (const request of [...bad, { search: '', after: { title: '', id: 'no' } }])
      expect(await listLessonsPage(c.member.client, c.member.id, request)).toEqual({ success: false, error: 'invalid' })
    const cursors = [
      { ...cursor, id: 'no' },
      { ...cursor, group: 4 },
      { ...cursor, group: 1.5 },
      { ...cursor, order: Infinity },
    ]
    for (const request of [...bad, ...cursors.map((after) => ({ search: '', after }))])
      expect(await listCoursesPage(c.member.client, c.member.id, request)).toEqual({ success: false, error: 'invalid' })
  })

  // An empty page would read as "no match" and leave the member on the screen.
  it('refuse a suspended and a removed member', async () => {
    const request = { search: '', after: null }
    for (const who of [c.suspended, c.removed]) {
      expect(await listLessonsPage(who.client, who.id, request)).toEqual({ success: false, error: 'forbidden' })
      expect(await listCoursesPage(who.client, who.id, request)).toEqual({ success: false, error: 'forbidden' })
    }
  })

  it('are closed to a signed-out caller and to the service role', async () => {
    for (const client of [c.anon.client, service])
      for (const fn of ['lessons_page', 'courses_page']) expect((await client.rpc(fn)).error?.code).toBe('42501')
  })
})

describe('optional activities', () => {
  const optional = (id: string) => update('lesson_activities', { id }, { is_optional: true })

  it('counts required steps only, and a course started by an optional one', async () => {
    const t = token()
    const who = await callers()
    const started = await lesson(`Started ${t}`, 2)
    const finished = await lesson(`Finished ${t}`, 2)
    const none = await lesson(`None ${t}`, 1)
    for (const id of [started.activities[1]!, finished.activities[1]!, none.activities[0]!]) await optional(id)
    for (const [l, activity] of [
      [started, started.activities[1]!],
      [finished, finished.activities[0]!],
      [none, none.activities[0]!],
    ] as const)
      await insert('activity_progress', { member_id: who.member.id, lesson_id: l.id, activity_id: activity })

    const counts = (await lessons(t, undefined, who.member)).items.map((l) => [l.title, l.activityCount, l.completed])
    expect(counts).toEqual([
      [`Finished ${t}`, 1, 1],
      [`None ${t}`, 0, 0],
      [`Started ${t}`, 1, 0],
    ])
    const ids = {
      started: await course(`A ${t}`, [started.id]),
      finished: await course(`B ${t}`, [finished.id]),
      none: await course(`C ${t}`, [none.id]),
    }
    const cards = (await courses(t, null, undefined, who.member)).items
    const card = (id: string) => cards.find((x) => x.id === id)
    expect(card(ids.started)).toMatchObject({ started: true, done: 0 })
    expect(card(ids.finished)).toMatchObject({ started: true, done: 1 })
    expect(card(ids.none)).toMatchObject({ started: true, done: 0 })
  })
})
