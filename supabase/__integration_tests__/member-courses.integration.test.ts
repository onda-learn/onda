import { beforeAll, describe, expect, it } from 'vitest'
import { insertContent, prepareContent } from '@/server/content/load-content'
import { readStarterCourse } from '@/server/starter/load'
import {
  activeMembers,
  callers,
  canInsert,
  errorCode,
  insert,
  lessonTree,
  newCaller,
  only,
  readers,
  service,
  setMember,
  stored,
  update,
  type Caller,
  type Callers,
  type Row,
} from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  c = await callers()
  await setMember(c.member.id, { display_name: 'Lan' })
})

// In these tests `member` owns the course and `other` is another active member.
const newCourse = async (extra: Row = {}) =>
  (await insert('courses', { title: 'Course', created_by: c.member.id, ...extra })).id as string
const addMember = async (courseId: string, who: Caller) =>
  (await insert('course_members', { course_id: courseId, member_id: who.id })).id as string
const rpc = async (who: Caller, fn: string, args: Row = {}) => {
  const { data, error } = await who.client.rpc(fn, args)
  return { data, code: error?.code ?? null }
}
const code = async (who: Caller, fn: string, args: Row = {}) => (await rpc(who, fn, args)).code
const course = (id: string) => stored('courses', { id })
const requested = () => ({ status: 'published', public_requested_at: new Date().toISOString() })
const disabled = () => ({
  status: 'disabled',
  disabled_at: new Date().toISOString(),
  disabled_by: c.admin.id,
  disable_note: 'Out of date',
})
const notActive = () => [c.suspended, c.removed]

describe('publish_course and unpublish_course', () => {
  it('lets the owner publish a draft, unpublish it and publish it again', async () => {
    const id = await newCourse()
    for (const [fn, status] of [
      ['publish_course', 'published'],
      ['unpublish_course', 'unpublished'],
      ['publish_course', 'published'],
    ] as const) {
      expect(await code(c.member, fn, { p_course: id })).toBeNull()
      expect(await course(id)).toMatchObject({ status })
    }
    expect((await course(id))?.published_at).not.toBeNull()
  })

  it('lets an admin publish and unpublish the course of another member, who stays its owner', async () => {
    const id = await newCourse()
    for (const [fn, status] of [
      ['publish_course', 'published'],
      ['unpublish_course', 'unpublished'],
    ] as const) {
      expect(await code(c.admin, fn, { p_course: id })).toBeNull()
      expect(await course(id)).toMatchObject({ status, created_by: c.member.id })
    }
  })

  it('lets an admin enable the course of a suspended owner, then publish it', async () => {
    const id = await newCourse({ ...disabled(), created_by: c.suspended.id })
    expect(await code(c.suspended, 'publish_course', { p_course: id })).toBe('ON022')
    expect(await code(c.admin, 'enable_course', { p_course: id })).toBeNull()
    expect(await code(c.admin, 'publish_course', { p_course: id })).toBeNull()
    expect(await course(id)).toMatchObject({ status: 'published', created_by: c.suspended.id })
  })

  it('refuses a member who is not the owner, a former admin too', async () => {
    const draft = await newCourse()
    const live = await newCourse({ status: 'published' })
    const former = await newCaller({ is_admin: true })
    await setMember(former.id, { is_admin: false })
    for (const who of [c.other, former]) {
      expect(await code(who, 'publish_course', { p_course: draft })).toBe('ON030')
      expect(await code(who, 'unpublish_course', { p_course: live })).toBe('ON030')
    }
    for (const who of notActive()) expect(await code(who, 'publish_course', { p_course: draft })).toBe('ON022')
    expect(await code(c.anon, 'publish_course', { p_course: draft })).not.toBeNull()
    expect(await course(draft)).toMatchObject({ status: 'draft' })
  })

  it('refuses the wrong state: a disabled, deleted or missing course, and unpublishing a draft', async () => {
    for (const p_course of [
      await newCourse(disabled()),
      await newCourse({ status: 'published', is_deleted: true }),
      crypto.randomUUID(),
    ]) {
      expect(await code(c.member, 'publish_course', { p_course })).toBe('ON030')
      expect(await code(c.member, 'unpublish_course', { p_course })).toBe('ON030')
    }
    expect(await code(c.member, 'unpublish_course', { p_course: await newCourse() })).toBe('ON030')
    expect(await code(c.member, 'publish_course', { p_course: await newCourse({ status: 'published' }) })).toBe('ON030')
  })
})

describe('request, approve and decline a public course', () => {
  it('lets the owner ask, which clears an earlier decline', async () => {
    const id = await newCourse({
      ...requested(),
      public_declined_at: new Date().toISOString(),
      public_declined_by: c.admin.id,
      public_decline_note: 'No',
    })
    expect(await code(c.member, 'request_public_course', { p_course: id })).toBeNull()
    const row = await course(id)
    expect(row).toMatchObject({ public_declined_at: null, public_declined_by: null, public_decline_note: null })
    expect(row?.public_requested_at).not.toBeNull()
  })

  it('refuses a request by another, or on a course that is not published and invited', async () => {
    const id = await newCourse({ status: 'published' })
    expect(await code(c.other, 'request_public_course', { p_course: id })).toBe('ON030')
    expect(await code(c.suspended, 'request_public_course', { p_course: id })).toBe('ON022')
    for (const state of [
      {},
      { status: 'unpublished' },
      disabled(),
      { status: 'published', audience: 'everyone' },
      { status: 'published', is_deleted: true },
    ])
      expect(await code(c.member, 'request_public_course', { p_course: await newCourse(state) })).toBe('ON030')
  })

  it('lets an admin ask for the course of another member', async () => {
    const id = await newCourse({ status: 'published' })
    expect(await code(c.admin, 'request_public_course', { p_course: id })).toBeNull()
    expect((await course(id))?.public_requested_at).not.toBeNull()
  })

  it('lets an admin approve a request: the course is for everyone', async () => {
    const id = await newCourse(requested())
    expect(await code(c.admin, 'approve_public_course', { p_course: id })).toBeNull()
    expect(await course(id)).toMatchObject({ audience: 'everyone' })
    expect(await code(c.admin, 'approve_public_course', { p_course: id })).toBe('ON030')
  })

  it('lets an admin decline with a trimmed note, then refuses both moves', async () => {
    const id = await newCourse(requested())
    expect(await code(c.admin, 'decline_public_course', { p_course: id, p_note: ' Add a source. ' })).toBeNull()
    const row = await course(id)
    expect(row).toMatchObject({
      audience: 'invited',
      public_declined_by: c.admin.id,
      public_decline_note: 'Add a source.',
    })
    expect(row?.public_declined_at).not.toBeNull()
    expect(await code(c.admin, 'approve_public_course', { p_course: id })).toBe('ON030')
    expect(await code(c.admin, 'decline_public_course', { p_course: id, p_note: 'Again' })).toBe('ON030')
  })

  it('refuses a member, the owner, a bad note and a course with no request to answer', async () => {
    const id = await newCourse(requested())
    for (const who of [c.member, c.other, c.suspended]) {
      expect(await code(who, 'approve_public_course', { p_course: id })).toBe('ON022')
      expect(await code(who, 'decline_public_course', { p_course: id, p_note: 'No' })).toBe('ON022')
    }
    for (const p_note of ['', '   ', 'x'.repeat(501), null])
      expect(await code(c.admin, 'decline_public_course', { p_course: id, p_note })).toBe('ON023')
    for (const state of [
      { status: 'published' },
      { ...requested(), status: 'unpublished' },
      { ...requested(), is_deleted: true },
    ]) {
      const p_course = await newCourse(state)
      expect(await code(c.admin, 'approve_public_course', { p_course })).toBe('ON030')
      expect(await code(c.admin, 'decline_public_course', { p_course, p_note: 'No' })).toBe('ON030')
    }
    expect(await course(id)).toMatchObject({ audience: 'invited', public_declined_at: null })
  })

  it('lists for an admin the waiting courses, oldest request first', async () => {
    const at = (s: number) => new Date(Date.UTC(2020, 0, 1, 0, 0, s)).toISOString()
    const later = await newCourse({ status: 'published', public_requested_at: at(2) })
    const earlier = await newCourse({ status: 'published', public_requested_at: at(1) })
    const hidden = await newCourse({ status: 'unpublished', public_requested_at: at(0) })
    const open = await newCourse({ status: 'published', audience: 'everyone', public_requested_at: at(0) })
    const gone = await newCourse({ status: 'published', public_requested_at: at(0), is_deleted: true })
    const { data, code: error } = await rpc(c.admin, 'courses_to_review')
    expect(error).toBeNull()
    const mine = (data as Row[]).filter((r) => [later, earlier, hidden, open, gone].includes(r.id as string))
    expect(mine.map((r) => r.id)).toEqual([earlier, later])
    expect(mine[0]).toMatchObject({ title: 'Course', owner_display_name: 'Lan' })
    for (const who of [c.member, c.other, c.suspended]) expect(await code(who, 'courses_to_review')).toBe('ON022')
  })
})

describe('disable_course and enable_course', () => {
  it('lets an admin disable a published course with a note, and enable it as unpublished', async () => {
    const id = await newCourse({ status: 'published' })
    expect(await code(c.admin, 'disable_course', { p_course: id, p_note: ' Out of date. ' })).toBeNull()
    const row = await course(id)
    expect(row).toMatchObject({
      status: 'disabled',
      published_at: null,
      disabled_by: c.admin.id,
      disable_note: 'Out of date.',
    })
    expect(row?.disabled_at).not.toBeNull()
    expect(await code(c.admin, 'enable_course', { p_course: id })).toBeNull()
    const back = await course(id)
    expect(back).toMatchObject({
      status: 'unpublished',
      published_at: null,
      disabled_at: null,
      disabled_by: null,
      disable_note: null,
    })
    expect(await readers(c, 'courses', { id })).toEqual(only('admin', 'member'))
    expect(await code(c.member, 'publish_course', { p_course: id })).toBeNull()
    expect((await course(id))?.published_at).not.toBeNull()
  })

  it('disables an unpublished course, which the owner cannot publish until it is enabled', async () => {
    const id = await newCourse({ status: 'unpublished' })
    expect(await code(c.admin, 'disable_course', { p_course: id, p_note: 'No' })).toBeNull()
    expect(await course(id)).toMatchObject({ status: 'disabled', published_at: null })
    expect(await code(c.member, 'publish_course', { p_course: id })).toBe('ON030')
  })

  it('refuses a caller who is not an admin, the owner too, and a bad note', async () => {
    const live = await newCourse({ status: 'published' })
    const off = await newCourse(disabled())
    for (const who of [c.member, c.other, c.suspended]) {
      expect(await code(who, 'disable_course', { p_course: live, p_note: 'No' })).toBe('ON022')
      expect(await code(who, 'enable_course', { p_course: off })).toBe('ON022')
    }
    for (const p_note of ['', '  ', 'x'.repeat(501), null])
      expect(await code(c.admin, 'disable_course', { p_course: live, p_note })).toBe('ON023')
  })

  it('refuses the wrong state', async () => {
    for (const state of [{}, disabled(), { status: 'published', is_deleted: true }])
      expect(await code(c.admin, 'disable_course', { p_course: await newCourse(state), p_note: 'No' })).toBe('ON030')
    for (const state of [{}, { status: 'published' }, { ...disabled(), is_deleted: true }])
      expect(await code(c.admin, 'enable_course', { p_course: await newCourse(state) })).toBe('ON030')
  })
})

describe('a course cover', () => {
  it('is set by the service role, never by the owner', async () => {
    const id = await newCourse()
    const file = { purpose: 'course_cover', filename: 'c.png', media_type: 'image/png', size_bytes: 1 }
    const cover = (await insert('files', file)).id as string
    expect(await errorCode(c.member.client.from('courses').update({ cover_file_id: cover }).eq('id', id))).toBe('42501')
    await update('courses', { id }, { cover_file_id: cover })
    expect(await course(id)).toMatchObject({ cover_file_id: cover })
  })
})

describe('join_course and course_preview', () => {
  it('adds the caller once to a published course, and refuses them after a removal until the owner adds them', async () => {
    const id = await newCourse({ status: 'published' })
    const rows = async () =>
      (await service.from('course_members').select('id').eq('course_id', id).eq('is_deleted', false)).data ?? []
    expect(await code(c.other, 'join_course', { p_course: id })).toBeNull()
    expect(await code(c.other, 'join_course', { p_course: id })).toBeNull()
    expect(await rows()).toHaveLength(1)
    await update('course_members', { course_id: id }, { is_deleted: true })
    expect(await code(c.other, 'join_course', { p_course: id })).toBe('ON030')
    expect(await rows()).toHaveLength(0)
    const added = await c.member.client.from('course_members').insert({ course_id: id, member_id: c.other.id })
    expect(added.error).toBeNull()
    expect(await code(c.other, 'join_course', { p_course: id })).toBeNull()
    expect(await rows()).toHaveLength(1)
  })

  it('refuses a caller who is not active and a course that is not published', async () => {
    const id = await newCourse({ status: 'published' })
    for (const who of notActive()) {
      expect(await code(who, 'join_course', { p_course: id })).toBe('ON022')
      expect(await code(who, 'course_preview', { p_course: id })).toBe('ON022')
    }
    expect(await code(c.anon, 'join_course', { p_course: id })).not.toBeNull()
    for (const state of [{}, { status: 'unpublished' }, disabled(), { status: 'published', is_deleted: true }]) {
      const p_course = await newCourse(state)
      expect(await code(c.other, 'join_course', { p_course })).toBe('ON030')
      expect(await rpc(c.other, 'course_preview', { p_course })).toEqual({ data: [], code: null })
    }
  })

  it('previews a published invited course to a member who has not joined', async () => {
    const id = await newCourse({ status: 'published', description: 'About' })
    expect((await rpc(c.other, 'course_preview', { p_course: id })).data).toEqual([
      { title: 'Course', description: 'About', owner_display_name: 'Lan' },
    ])
  })
})

describe('course_members', () => {
  const newRow = async (courseId: string) => {
    const id = crypto.randomUUID()
    return { id, row: { id, course_id: courseId, member_id: c.other.id } }
  }

  it('lets only the owner or an admin add an active member', async () => {
    const courseId = await newCourse()
    for (const who of [c.other, c.suspended, c.removed]) {
      const { id, row } = await newRow(courseId)
      expect(await canInsert(who, 'course_members', row, { id })).toBe(false)
    }
    const byAdmin = await newRow(await newCourse())
    expect(await canInsert(c.admin, 'course_members', byAdmin.row, { id: byAdmin.id })).toBe(true)
    const id = crypto.randomUUID()
    expect(
      await canInsert(c.member, 'course_members', { id, course_id: courseId, member_id: c.suspended.id }, { id }),
    ).toBe(false)
    const ok = await newRow(courseId)
    expect(await canInsert(c.member, 'course_members', ok.row, { id: ok.id })).toBe(true)
  })

  it('lets only the owner or an admin remove a member', async () => {
    const byAdmin = await addMember(await newCourse(), c.other)
    expect(
      (await c.admin.client.from('course_members').update({ is_deleted: true }).eq('id', byAdmin)).error,
    ).toBeNull()
    expect(await stored('course_members', { id: byAdmin })).toMatchObject({ is_deleted: true, deleted_by: c.admin.id })
    const id = await addMember(await newCourse(), c.other)
    for (const who of [c.other, c.suspended, c.removed]) {
      await who.client.from('course_members').update({ is_deleted: true }).eq('id', id)
      expect(await stored('course_members', { id })).toMatchObject({ is_deleted: false })
    }
    expect((await c.member.client.from('course_members').update({ is_deleted: true }).eq('id', id)).error).toBeNull()
    expect(await stored('course_members', { id })).toMatchObject({ is_deleted: true, deleted_by: c.member.id })
  })

  it('shows a row to the owner, an admin and the member it names', async () => {
    const courseId = await newCourse()
    const id = await addMember(courseId, c.other)
    expect(await readers(c, 'course_members', { id })).toEqual(only('admin', 'member', 'other'))
    const ownerRow = await addMember(courseId, c.member)
    expect(await readers(c, 'course_members', { id: ownerRow })).toEqual(only('admin', 'member'))
  })
})

describe('course readers', () => {
  it('shows an invited course to its owner, admins and course members, and only while published to the latter', async () => {
    for (const [state, seen] of [
      [{}, only('admin', 'member')],
      [{ status: 'published' }, activeMembers],
      [{ status: 'unpublished' }, only('admin', 'member')],
      [disabled(), only('admin', 'member')],
    ] as const) {
      const id = await newCourse(state)
      await addMember(id, c.other)
      expect(await readers(c, 'courses', { id })).toEqual(seen)
    }
    expect(await readers(c, 'courses', { id: await newCourse({ status: 'published' }) })).toEqual(
      only('admin', 'member'),
    )
  })

  it('shows a placement of a shared lesson to a course member of an invited course only', async () => {
    const place = async (audience: string) => {
      const courseId = await newCourse({ status: 'published', audience })
      const lessonId = (await lessonTree({ authorId: c.member.id, shared: true })).lessonId
      const lectureId = (await insert('lectures', { course_id: courseId, title: 'L', position: 1 })).id as string
      const row = { lecture_id: lectureId, course_id: courseId, lesson_id: lessonId, position: 1 }
      return { courseId, id: (await insert('lecture_lessons', row)).id as string }
    }
    const invited = await place('invited')
    await addMember(invited.courseId, c.other)
    expect(await readers(c, 'lecture_lessons', { id: invited.id })).toEqual(activeMembers)
    const open = await place('everyone')
    await addMember(open.courseId, c.other)
    expect(await readers(c, 'lecture_lessons', { id: open.id })).toEqual(only('admin', 'member'))
  })
})

describe('the loaders, as the service role', () => {
  it('writes the starter course for everyone, published and owned by the admin', async () => {
    const tag = crypto.randomUUID().slice(0, 8)
    const starter = readStarterCourse('en')
    // Own titles, so the local stack's starter course is left alone.
    const content = {
      courses: starter.courses.map((x) => ({ ...x, title: `Starter ${tag}` })),
      lessons: starter.lessons.map((l) => ({ ...l, title: `${l.title} ${tag}` })),
    }
    const prepared = prepareContent(content, c.admin.id)
    await insertContent(service, prepared)
    expect(await course(prepared.courses[0]!.row.id)).toMatchObject({
      status: 'published',
      audience: 'everyone',
      created_by: c.admin.id,
    })
  })

  it('lets the service role write a course with no owner', async () => {
    const id = (await insert('courses', { title: 'No owner' })).id as string
    expect(await course(id)).toMatchObject({ created_by: null, audience: 'invited', status: 'draft' })
    await update('courses', { id }, { status: 'unpublished' })
    expect(await readers(c, 'courses', { id })).toEqual(only('admin'))
  })
})
