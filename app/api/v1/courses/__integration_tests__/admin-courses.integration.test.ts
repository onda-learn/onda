import { describe, expect, it, vi } from 'vitest'
import { POST as disableRoute } from '@/app/api/v1/courses/[id]/disable/route'
import { POST as enableRoute } from '@/app/api/v1/courses/[id]/enable/route'
import { POST as featureRoute } from '@/app/api/v1/courses/[id]/feature/route'
import { POST as approveRoute } from '@/app/api/v1/courses/[id]/opening/approve/route'
import { POST as declineRoute } from '@/app/api/v1/courses/[id]/opening/decline/route'
import { GET as courseRoute } from '@/app/api/v1/courses/[id]/route'
import { POST as unfeatureRoute } from '@/app/api/v1/courses/[id]/unfeature/route'
import { GET as openingsRoute } from '@/app/api/v1/openings/route'
import { insert, newCaller, setMember, stored, type Caller, type Row } from '@/tests/support/onda-db'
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

async function call(caller: Caller, route: Handler, method: string, id: string, body?: unknown) {
  const { data } = await caller.client.auth.getSession()
  const request = new Request('http://onda.test/api/v1', {
    method,
    headers: { Authorization: `Bearer ${data.session!.access_token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return (await (await route(request, { params: Promise.resolve({ id }) })).json()) as Answer
}

const post =
  (route: Handler) =>
  (who: Caller, id: string, body: unknown = {}) =>
    call(who, route, 'POST', id, body)
const approve = post(approveRoute)
const decline = (who: Caller, id: string, note: unknown) => post(declineRoute)(who, id, { note })
const feature = post(featureRoute)
const unfeature = post(unfeatureRoute)
const disable = (who: Caller, id: string, note: unknown) => post(disableRoute)(who, id, { note })
const enable = post(enableRoute)
const openings = (who: Caller) => call(who, openingsRoute, 'GET', '')
const read = (who: Caller, id: string) => call(who, courseRoute, 'GET', id)

const [owner, learner, admin, revoked] = await Promise.all([
  newCaller({ display_name: 'Owner of courses' }),
  newCaller(),
  newCaller({ is_admin: true }),
  newCaller({ is_admin: true }),
])
await setMember(revoked.id, { is_admin: false })

async function newCourse(state: Row = {}) {
  const row = await insert('courses', { title: `Course ${crypto.randomUUID()}`, created_by: owner.id, ...state })
  return row.id as string
}
const published = (state: Row = {}) => newCourse({ status: 'published', ...state })
const asked = (at = new Date().toISOString()) => published({ public_requested_at: at })
const disabled = () =>
  newCourse({ status: 'disabled', disabled_at: new Date().toISOString(), disabled_by: admin.id, disable_note: 'x' })
const course = (id: string) => stored('courses', { id }) as Promise<Row>
const conflict = (message: string) => ({
  success: false,
  error: 'conflict',
  issues: [{ field: 'status', message }],
})
const badNote = { success: false, error: 'invalid', issues: [{ field: 'note' }] }
const notAsked = 'The owner has not asked to open this course.'
const wasDeclined = 'The request was declined. The owner can ask again.'

describe('who may', () => {
  it('refuses every task to who is no admin now, before reading the course', async () => {
    const id = await asked()
    const before = await course(id)
    const tasks = (target: string) => [
      (who: Caller) => openings(who),
      (who: Caller) => approve(who, target),
      (who: Caller) => decline(who, target, 'No'),
      (who: Caller) => feature(who, target),
      (who: Caller) => unfeature(who, target),
      (who: Caller) => disable(who, target, 'No'),
      (who: Caller) => enable(who, target),
    ]
    for (const task of [...tasks(id), ...tasks(crypto.randomUUID())])
      for (const who of [learner, owner, revoked])
        expect(await task(who)).toEqual({ success: false, error: 'not_admin' })
    expect(await course(id)).toEqual(before)
  })

  it('answers not_found for an unknown or deleted course', async () => {
    for (const id of [await newCourse({ is_deleted: true }), crypto.randomUUID(), 'nope'])
      for (const answer of [
        await approve(admin, id),
        await decline(admin, id, 'No'),
        await feature(admin, id),
        await unfeature(admin, id),
        await disable(admin, id, 'No'),
        await enable(admin, id),
      ])
        expect(answer).toEqual({ success: false, error: 'not_found' })
  })
})

describe('requests to open', () => {
  it('lists the waiting ones, the oldest first', async () => {
    const later = await asked('2020-01-02T00:00:00Z')
    const first = await asked('2020-01-01T00:00:00Z')
    const answer = await openings(admin)
    expect(answer.data.next).toBeNull()
    const mine = (answer.data.items as Row[]).filter((i) => i.courseId === first || i.courseId === later)
    expect(mine).toEqual(
      [first, later].map((courseId) => ({
        courseId,
        title: expect.any(String),
        owner: 'Owner of courses',
        requestedAt: expect.stringContaining('2020-01-0'),
      })),
    )
  })

  it('approves once asked, and every member then reads the course', async () => {
    const id = await asked()
    expect((await read(learner, id)).error).toBe('not_found')
    for (let i = 0; i < 2; i++)
      expect((await approve(admin, id)).data).toMatchObject({ id, audience: 'everyone', opening: null })
    expect((await read(learner, id)).data).toMatchObject({ id })
    expect(await decline(admin, id, 'No')).toEqual(conflict('The course is open to everyone already.'))
  })

  it('refuses approve and decline with what to do first', async () => {
    const declined = await asked()
    await decline(admin, declined, 'Why')
    const closed = { public_requested_at: new Date().toISOString() }
    for (const [id, message] of [
      [await published(), notAsked],
      [declined, wasDeclined],
      [
        await newCourse({ status: 'unpublished', ...closed }),
        'The course is not published. Its owner publishes it first.',
      ],
      [
        await newCourse({
          status: 'disabled',
          disabled_at: new Date().toISOString(),
          disabled_by: admin.id,
          disable_note: 'x',
          ...closed,
        }),
        'The course is disabled. Enable it first.',
      ],
    ] as const) {
      expect(await approve(admin, id)).toEqual(conflict(message))
      expect(await decline(admin, id, 'Other')).toEqual(conflict(message))
    }
  })

  it('declines with a note of 1 to 500 characters and keeps the audience', async () => {
    const id = await asked()
    for (const note of ['', '  ', 'x'.repeat(501), undefined])
      expect(await decline(admin, id, note)).toMatchObject(badNote)
    // An emoji is one character.
    for (const note of ['x', 'y'.repeat(500), '🐙'.repeat(500)]) {
      const one = await asked()
      expect((await decline(admin, one, ` ${note} `)).data).toMatchObject({
        audience: 'invited',
        opening: { state: 'declined', note },
      })
      expect((await decline(admin, one, note)).success).toBe(true)
    }
    expect(await decline(admin, id, 'a\u0000b')).toMatchObject({ error: 'invalid' })
  })
})

describe('featured', () => {
  it('marks and unmarks a course in any status, and changes nothing else', async () => {
    const id = await newCourse()
    // The mark, and when and by whom the row changed.
    const rest = async () => ({ ...(await course(id)), is_featured: null, updated_at: null, updated_by: null })
    const before = await rest()
    for (const [task, featured] of [
      [feature, true],
      [feature, true],
      [unfeature, false],
      [unfeature, false],
    ] as const) {
      expect((await task(admin, id)).data).toMatchObject({ featured, owned: false })
      expect((await course(id)).is_featured).toBe(featured)
    }
    expect(await rest()).toEqual(before)
    expect((await feature(admin, await disabled())).success).toBe(true)
  })
})

describe('disable and enable', () => {
  it('disables a published or unpublished course with its note, and enables it as unpublished', async () => {
    for (const id of [await published(), await newCourse({ status: 'unpublished' })]) {
      for (const note of ['', 'x'.repeat(501)]) expect(await disable(admin, id, note)).toMatchObject(badNote)
      for (let i = 0; i < 2; i++)
        expect((await disable(admin, id, 'Broken')).data).toMatchObject({ status: 'disabled', disabledNote: 'Broken' })
      expect(await disable(admin, id, 'Other')).toEqual(conflict('The course is disabled already.'))
      for (let i = 0; i < 2; i++)
        expect((await enable(admin, id)).data).toMatchObject({ status: 'unpublished', disabledNote: null })
    }
  })

  it('refuses a draft, and enabling what is not disabled', async () => {
    const draft = await newCourse()
    expect(await disable(admin, draft, 'No')).toEqual(
      conflict('Only a published or unpublished course can be disabled.'),
    )
    for (const id of [draft, await published()])
      expect(await enable(admin, id)).toEqual(conflict('The course is not disabled.'))
  })

  it('answers the course to overlapping repeats', async () => {
    for (const task of [
      async () => [await published(), (id: string) => disable(admin, id, 'Same')] as const,
      async () => [await disabled(), (id: string) => enable(admin, id)] as const,
      async () => [await asked(), (id: string) => approve(admin, id)] as const,
      async () => [await asked(), (id: string) => decline(admin, id, 'Same')] as const,
    ]) {
      const [id, run] = await task()
      for (const answer of await Promise.all([run(id), run(id), run(id)]))
        expect(answer).toMatchObject({ success: true })
    }
  })

  it('takes no unknown field', async () => {
    const id = await published()
    for (const route of [approveRoute, featureRoute, unfeatureRoute, enableRoute, disableRoute, declineRoute])
      expect(await call(admin, route, 'POST', id, { no: 1, note: undefined })).toMatchObject({ error: 'invalid' })
  })
})
