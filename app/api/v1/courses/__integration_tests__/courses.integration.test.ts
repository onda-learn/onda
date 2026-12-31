import { describe, expect, it, vi } from 'vitest'
import { PUT as arrangeRoute } from '@/app/api/v1/courses/[id]/arrangement/route'
import { POST as publishRoute } from '@/app/api/v1/courses/[id]/publish/route'
import { DELETE as deleteRoute, GET as readRoute, PATCH as patchRoute } from '@/app/api/v1/courses/[id]/route'
import { POST as unpublishRoute } from '@/app/api/v1/courses/[id]/unpublish/route'
import { GET as listRoute, POST as createRoute } from '@/app/api/v1/courses/route'
import {
  draftLesson,
  insert,
  newCaller,
  publish,
  setMember,
  share,
  stored,
  update,
  type Caller,
  type Row,
} from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

// The route modules read the settings at call time, so setting them here is early enough.
vi.mock('server-only', () => ({}))
const local = localStack()
process.env.SUPABASE_URL = local.url
process.env.SUPABASE_PUBLISHABLE_KEY = local.publishableKey
process.env.SUPABASE_SECRET_KEY = local.secretKey

type Answer = {
  success: boolean
  data?: any // eslint-disable-line @typescript-eslint/no-explicit-any
  error?: string
  issues?: { field: string; message: string }[]
}
type Handler = (request: Request, context: { params: Promise<{ id: string }> }) => Promise<Response>

async function call(caller: Caller, route: Handler, method: string, id = '', body?: unknown, query = '') {
  const { data } = await caller.client.auth.getSession()
  const request = new Request(`http://onda.test/api/v1/courses${query}`, {
    method,
    headers: { Authorization: `Bearer ${data.session!.access_token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return (await (await route(request, { params: Promise.resolve({ id }) })).json()) as Answer
}

const create = (who: Caller, body: Row) => call(who, createRoute, 'POST', '', body)
const read = (who: Caller, id: string) => call(who, readRoute, 'GET', id)
const patch = (who: Caller, id: string, body: unknown) => call(who, patchRoute, 'PATCH', id, body)
const arrange = (who: Caller, id: string, lectures: unknown) => call(who, arrangeRoute, 'PUT', id, { lectures })
const publishIt = (who: Caller, id: string) => call(who, publishRoute, 'POST', id, {})
const unpublishIt = (who: Caller, id: string) => call(who, unpublishRoute, 'POST', id, {})
const remove = (who: Caller, id: string) => call(who, deleteRoute, 'DELETE', id)
const list = (who: Caller, search: string) =>
  call(who, listRoute, 'GET', '', undefined, `?search=${encodeURIComponent(search)}`)

const [owner, learner, other, admin] = await Promise.all([
  newCaller(),
  newCaller(),
  newCaller(),
  newCaller({ is_admin: true }),
])

async function newCourse(title = `Course ${crypto.randomUUID()}`) {
  const id = crypto.randomUUID()
  expect((await create(owner, { id, title })).success).toBe(true)
  return id
}

async function publishedLesson(title = 'Placed') {
  const id = await draftLesson({ title, created_by: admin.id })
  await publish(id, admin.id)
  return id
}

const invite = (courseId: string, memberId: string) =>
  insert('course_members', { course_id: courseId, member_id: memberId })

const coverFile = async (memberId: string) =>
  (
    await insert('files', {
      purpose: 'course_cover',
      filename: 'a.png',
      media_type: 'image/png',
      size_bytes: 10,
      status: 'verified',
      verified_at: new Date().toISOString(),
      created_by: memberId,
    })
  ).id as string

describe('create', () => {
  it('stores one draft for invited members, and a repeat returns it', async () => {
    const id = crypto.randomUUID()
    const first = await create(owner, { id, title: 'Mine', description: 'About', theme: 'islands' })
    expect(first.data).toEqual({
      id,
      path: `/courses/${id}`,
      title: 'Mine',
      description: 'About',
      theme: 'islands',
      cover: null,
      quiz: true,
      status: 'draft',
      audience: 'invited',
      owned: true,
      featured: false,
      lectures: [],
      opening: null,
      disabledNote: null,
    })
    const again = await create(owner, { id, title: 'Another' })
    expect(again.data.title).toBe('Mine')
    for (const who of [other, admin])
      expect(await create(who, { id, title: 'Taken' })).toEqual({ success: false, error: 'conflict' })
  })

  it('refuses a bad value', async () => {
    const answer = await create(owner, { id: crypto.randomUUID(), title: ' ', theme: 'sea' })
    expect(answer.issues?.map((i) => i.field).sort()).toEqual(['theme', 'title'])
  })
})

describe('change', () => {
  it('stores each field, keeps an absent one and clears on null', async () => {
    const id = await newCourse()
    const set = await patch(owner, id, {
      title: 'Renamed',
      description: 'About',
      theme: 'mountains',
      cover: { illustration: 'palm' },
      quiz: false,
    })
    expect(set.data).toMatchObject({
      title: 'Renamed',
      description: 'About',
      theme: 'mountains',
      cover: { illustration: 'palm' },
      quiz: false,
    })
    const cleared = await patch(owner, id, { description: null, cover: null, quiz: true })
    expect(cleared.data).toMatchObject({ title: 'Renamed', description: null, cover: null, quiz: true })
  })

  it('refuses an empty body and another value, and writes nothing', async () => {
    const id = await newCourse()
    expect(await patch(owner, id, {})).toMatchObject({ error: 'invalid' })
    for (const body of [{ theme: 'sea' }, { cover: { illustration: 'dog' } }, { title: 'x'.repeat(121) }])
      expect(await patch(owner, id, { quiz: false, ...body })).toMatchObject({ error: 'invalid' })
    expect((await read(owner, id)).data.quiz).toBe(true)
  })

  it('keeps the old cover when a field cannot be stored', async () => {
    const id = await newCourse()
    const answer = await patch(owner, id, { cover: { illustration: 'summit' }, title: 'a\u0000b' })
    expect(answer).toMatchObject({ error: 'invalid' })
    expect((await read(owner, id)).data.cover).toBeNull()
  })

  it.each([
    ['U+0000', 'a\u0000b'],
    ['a lone surrogate', 'a\ud83d'],
  ])('refuses %s in create, change and arrangement', async (_, text) => {
    const id = await newCourse()
    const invalid = { error: 'invalid', issues: [{ field: 'body' }] }
    expect(await create(owner, { id: crypto.randomUUID(), title: text })).toMatchObject(invalid)
    expect(await patch(owner, id, { title: text })).toMatchObject(invalid)
    expect(await arrange(owner, id, [{ title: text, lessons: [] }])).toMatchObject(invalid)
  })

  it('takes only a verified cover of the owner', async () => {
    const id = await newCourse()
    const own = await coverFile(owner.id)
    expect((await patch(owner, id, { cover: { file: own } })).data.cover).toEqual({ file: own })
    expect((await patch(owner, id, { cover: { file: own } })).success).toBe(true)
    const refused = await patch(owner, id, { title: 'No', cover: { file: await coverFile(other.id) } })
    expect(refused).toMatchObject({ error: 'invalid', issues: [{ field: 'cover.file' }] })
    expect((await read(owner, id)).data).toMatchObject({ cover: { file: own } })
    expect((await read(owner, id)).data.title).not.toBe('No')
  })
})

describe('arrangement', () => {
  it('keeps the order and the id of a kept lecture', async () => {
    const id = await newCourse()
    const [a, b, c] = await Promise.all([publishedLesson('A'), publishedLesson('B'), publishedLesson('C')])
    const first = await arrange(owner, id, [
      { title: 'One', lessons: [a] },
      { title: 'Two', lessons: [b, c] },
      { title: 'Three', lessons: [] },
    ])
    const [one, two] = first.data.lectures
    expect(first.data.lectures.map((l: Row) => l.title)).toEqual(['One', 'Two', 'Three'])
    expect(two.lessons).toEqual([
      { id: b, title: 'B', status: 'published' },
      { id: c, title: 'C', status: 'published' },
    ])
    const second = await arrange(owner, id, [
      { id: two.id, title: 'Two again', lessons: [c, a] },
      { id: one.id, title: 'One', lessons: [b] },
    ])
    expect(second.data.lectures.map((l: Row) => [l.id, (l.lessons as Row[]).map((x) => x.id)])).toEqual([
      [two.id, [c, a]],
      [one.id, [b]],
    ])
  })

  it('names a refused lesson or lecture and keeps the former arrangement', async () => {
    const id = await newCourse()
    const good = await publishedLesson()
    const draft = await draftLesson({ created_by: owner.id })
    const theirs = await draftLesson({ created_by: other.id })
    await share(theirs)
    const before = (await arrange(owner, id, [{ title: 'Kept', lessons: [good] }])).data.lectures
    for (const bad of [draft, theirs]) {
      const answer = await arrange(owner, id, [{ title: 'New', lessons: [good, bad] }])
      expect(answer).toMatchObject({ error: 'invalid', issues: [{ field: 'lectures.0.lessons.1' }] })
      expect(answer.issues![0]!.message).toContain(bad)
    }
    const twice = await arrange(owner, id, [
      { title: 'New', lessons: [good] },
      { title: 'More', lessons: [good] },
    ])
    expect(twice).toMatchObject({ error: 'invalid', issues: [{ field: 'lectures.1.lessons.0' }] })
    const unknown = await arrange(owner, id, [{ id: crypto.randomUUID(), title: 'New', lessons: [] }])
    expect(unknown).toMatchObject({ error: 'invalid', issues: [{ field: 'lectures.0.id' }] })
    expect((await read(owner, id)).data.lectures).toEqual(before)
  })

  it('bounds the input', async () => {
    const id = await newCourse()
    const many = Array.from({ length: 501 }, () => crypto.randomUUID())
    expect(await arrange(owner, id, [{ title: 'Big', lessons: many }])).toMatchObject({ error: 'invalid' })
    const lectures = Array.from({ length: 51 }, () => ({ title: 'L', lessons: [] }))
    expect(await arrange(owner, id, lectures)).toMatchObject({ error: 'invalid' })
  })
})

describe('status', () => {
  it('publishes, unpublishes and publishes again, each safe to repeat', async () => {
    const id = await newCourse()
    expect(await unpublishIt(owner, id)).toMatchObject({ error: 'conflict', issues: [{ field: 'status' }] })
    for (const [move, status] of [
      [publishIt, 'published'],
      [unpublishIt, 'unpublished'],
      [publishIt, 'published'],
    ] as const) {
      expect((await move(owner, id)).data.status).toBe(status)
      expect((await move(owner, id)).data.status).toBe(status)
    }
  })

  it('leaves a disabled course to an admin, and shows its note to the owner only', async () => {
    const id = await newCourse()
    await invite(id, learner.id)
    await publishIt(owner, id)
    await update(
      'courses',
      { id },
      { status: 'disabled', disabled_at: new Date().toISOString(), disabled_by: admin.id, disable_note: 'Why' },
    )
    for (const move of [publishIt, unpublishIt]) {
      const answer = await move(owner, id)
      expect(answer).toMatchObject({ error: 'conflict' })
      expect(answer.issues![0]!.message).toContain('admin enables it first')
    }
    expect((await read(owner, id)).data.disabledNote).toBe('Why')
    expect((await read(admin, id)).data.disabledNote).toBe('Why')
    expect((await patch(owner, id, { title: 'Fixed' })).success).toBe(true)
  })
})

describe('readers', () => {
  it('shows each caller their part and hides the course from others', async () => {
    const tag = crypto.randomUUID()
    const id = await newCourse(`Đường dài ${tag}`)
    const lesson = await publishedLesson()
    await arrange(owner, id, [
      { title: 'Full', lessons: [lesson] },
      { title: 'Empty', lessons: [] },
    ])
    await invite(id, learner.id)
    for (const who of [learner, other]) expect(await read(who, id)).toEqual({ success: false, error: 'not_found' })
    await publishIt(owner, id)
    await update('courses', { id }, { public_requested_at: new Date().toISOString() })

    expect((await read(owner, id)).data).toMatchObject({ opening: { state: 'waiting', note: null } })
    expect((await read(admin, id)).data).toMatchObject({ owned: false, opening: { state: 'waiting' } })
    expect((await read(admin, id)).data.lectures).toHaveLength(2)
    const seen = (await read(learner, id)).data
    expect(seen).toMatchObject({ owned: false, opening: null, disabledNote: null })
    expect(seen.lectures.map((l: Row) => l.title)).toEqual(['Full'])
    expect(await read(other, id)).toEqual({ success: false, error: 'not_found' })
    expect(await read(owner, 'nope')).toEqual({ success: false, error: 'not_found' })

    const found = { id, title: `Đường dài ${tag}`, status: 'published', audience: 'invited' }
    expect((await list(owner, `duong dai ${tag}`)).data.items).toEqual([{ ...found, owned: true }])
    for (const who of [learner, admin]) expect((await list(who, tag)).data.items).toEqual([{ ...found, owned: false }])
    expect((await list(other, tag)).data.items).toEqual([])
  })

  it('refuses an owner task to everyone but the owner and an admin', async () => {
    const id = await newCourse()
    const revoked = await newCaller({ is_admin: true })
    await setMember(revoked.id, { is_admin: false })
    await invite(id, learner.id)
    await invite(id, revoked.id)
    const tasks = [
      (who: Caller) => patch(who, id, { title: 'Theirs' }),
      (who: Caller) => arrange(who, id, []),
      (who: Caller) => publishIt(who, id),
      (who: Caller) => unpublishIt(who, id),
    ]
    for (const task of tasks) expect(await task(learner)).toEqual({ success: false, error: 'not_found' })
    await publishIt(owner, id)
    for (const task of tasks) {
      for (const who of [learner, revoked]) expect(await task(who)).toEqual({ success: false, error: 'forbidden' })
      expect(await task(other)).toEqual({ success: false, error: 'not_found' })
    }
  })
})

describe("an admin on another member's course", () => {
  it('changes, publishes and unpublishes it, and its owner stays', async () => {
    const id = await newCourse()
    const file = await coverFile(admin.id)
    const changed = await patch(admin, id, { title: 'By admin', cover: { file } })
    expect(changed.data).toMatchObject({ title: 'By admin', cover: { file }, owned: false })
    expect((await publishIt(admin, id)).data).toMatchObject({ status: 'published', owned: false })
    expect((await unpublishIt(admin, id)).data).toMatchObject({ status: 'unpublished', owned: false })
    expect((await read(owner, id)).data.owned).toBe(true)
  })

  it("arranges it with the owner's shared lessons, never a third member's", async () => {
    const id = await newCourse()
    const [kept, more, third] = await Promise.all(
      [owner, owner, other].map((who) => draftLesson({ title: 'Shared', created_by: who.id })),
    )
    await Promise.all([kept!, more!, third!].map(share))
    expect((await arrange(owner, id, [{ title: 'One', lessons: [kept] }])).success).toBe(true)
    const arranged = await arrange(admin, id, [{ title: 'One', lessons: [kept, more] }])
    expect(arranged.data).toMatchObject({ owned: false })
    expect((arranged.data.lectures[0].lessons as Row[]).map((l) => l.id)).toEqual([kept, more])
    const refused = await arrange(admin, id, [{ title: 'One', lessons: [kept, third] }])
    expect(refused).toMatchObject({ error: 'invalid', issues: [{ field: 'lectures.0.lessons.1' }] })
    expect((await read(owner, id)).data.lectures).toEqual(arranged.data.lectures)
  })
})

describe('delete', () => {
  it('hides the course for its owner or an admin and keeps the lessons', async () => {
    const [mine, theirs] = await Promise.all([newCourse(), newCourse()])
    const lesson = await publishedLesson()
    await arrange(owner, mine, [{ title: 'One', lessons: [lesson] }])
    await invite(mine, learner.id)
    await publishIt(owner, mine)
    expect(await remove(learner, mine)).toEqual({ success: false, error: 'forbidden' })
    expect(await remove(other, mine)).toEqual({ success: false, error: 'not_found' })
    expect(await remove(owner, mine)).toEqual({ success: true, data: {} })
    expect(await remove(admin, theirs)).toEqual({ success: true, data: {} })
    expect(await remove(owner, mine)).toEqual({ success: false, error: 'not_found' })
    for (const id of [mine, theirs]) expect((await stored('courses', { id }))?.is_deleted).toBe(true)
    expect((await stored('lessons', { id: lesson }))?.is_deleted).toBe(false)
  })
})
