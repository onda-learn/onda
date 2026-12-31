import { describe, expect, it, vi } from 'vitest'
import { POST as candidatesRoute } from '@/app/api/v1/courses/[id]/candidates/route'
import { DELETE as removeRoute, PUT as addRoute } from '@/app/api/v1/courses/[id]/members/[memberId]/route'
import { GET as membersRoute } from '@/app/api/v1/courses/[id]/members/route'
import { POST as openingRoute } from '@/app/api/v1/courses/[id]/opening/route'
import { insert, newCaller, setMember, stored, update, type Caller, type Row } from '@/tests/support/onda-db'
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
type Handler = (request: Request, context: { params: Promise<{ id: string; memberId: string }> }) => Promise<Response>

async function call(
  caller: Caller,
  route: Handler,
  method: string,
  params: { id: string; memberId?: string },
  body?: unknown,
  query = '',
) {
  const { data } = await caller.client.auth.getSession()
  const request = new Request(`http://onda.test/api/v1/courses${query}`, {
    method,
    headers: { Authorization: `Bearer ${data.session!.access_token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const context = { params: Promise.resolve({ memberId: '', ...params }) }
  return (await (await route(request, context)).json()) as Answer
}

const find = (who: Caller, id: string, search: unknown) => call(who, candidatesRoute, 'POST', { id }, { search })
const members = (who: Caller, id: string, query = '') => call(who, membersRoute, 'GET', { id }, undefined, query)
const add = (who: Caller, id: string, memberId: string) => call(who, addRoute, 'PUT', { id, memberId })
const remove = (who: Caller, id: string, memberId: string) => call(who, removeRoute, 'DELETE', { id, memberId })
const ask = (who: Caller, id: string) => call(who, openingRoute, 'POST', { id }, {})

const tag = crypto.randomUUID().slice(0, 8)
const [owner, learner, other, admin, suspended, removed] = await Promise.all([
  newCaller(),
  newCaller({ display_name: `Đặng ${tag}` }),
  newCaller(),
  newCaller({ is_admin: true }),
  newCaller({ display_name: `Dang ${tag} S`, status: 'suspended' }),
  newCaller({ display_name: `Dang ${tag} R`, is_deleted: true }),
])

async function newCourse(state: Row = {}) {
  const row = await insert('courses', { title: `Course ${crypto.randomUUID()}`, created_by: owner.id, ...state })
  return row.id as string
}
const publishedCourse = () => newCourse({ status: 'published' })
const names = (answer: Answer) => (answer.data.items as Row[]).map((i) => i.name)

describe('find a member', () => {
  it('matches part of a name with or without accents, and a whole email, masking it', async () => {
    const id = await newCourse()
    for (const search of [`đặng ${tag}`, `dang ${tag}`, tag]) {
      const answer = await find(owner, id, search)
      expect(answer.data.items).toEqual([
        { id: learner.id, name: `Đặng ${tag}`, email: expect.stringMatching(/^it…@example\.test$/), added: false },
      ])
    }
    const email = (await learner.client.auth.getUser()).data.user!.email!
    expect((await find(owner, id, email.toUpperCase())).data.items).toMatchObject([{ id: learner.id }])
    expect((await find(owner, id, email.slice(0, 20))).data.items).toEqual([])
    await add(owner, id, learner.id)
    expect((await find(owner, id, tag)).data.items).toMatchObject([{ added: true }])
  })

  it('shows 20 and says when there are more', async () => {
    const id = await newCourse()
    const t = crypto.randomUUID().slice(0, 8)
    const twenty = await Promise.all(
      Array.from({ length: 20 }, (_, i) => newCaller({ display_name: `${t} ${100 + i}` })),
    )
    const all = (await find(owner, id, t)).data
    expect([all.items.length, all.more]).toEqual([twenty.length, false])
    await newCaller({ display_name: `${t} 200` })
    const cut = (await find(owner, id, t)).data
    expect([cut.items.length, cut.more]).toEqual([20, true])
    expect(cut.items.at(-1).name).toBe(`${t} 119`)
  })

  it('refuses a short, too long or unstorable search', async () => {
    const id = await newCourse()
    for (const search of ['a', ' a ', 'x'.repeat(201), 'ab\u0000', 'ab\ud800'])
      expect(await find(owner, id, search)).toMatchObject({ error: 'invalid', issues: [{ field: 'search' }] })
  })
})

describe('members', () => {
  it('adds once, refuses who is not active, and lists newest first', async () => {
    const id = await newCourse()
    for (let i = 0; i < 2; i++) expect(await add(owner, id, learner.id)).toEqual({ success: true, data: {} })
    for (const memberId of [suspended.id, removed.id, crypto.randomUUID(), 'nope'])
      expect(await add(owner, id, memberId)).toEqual({
        success: false,
        error: 'invalid',
        issues: [{ field: 'memberId', message: 'This is not an active member. Search again.' }],
      })
    await add(owner, id, other.id)
    const all = await members(owner, id)
    expect(all.data).toEqual({
      items: [
        { id: other.id, name: expect.any(String) },
        { id: learner.id, name: `Đặng ${tag}` },
      ],
      next: null,
    })
    expect(await members(owner, id, '?cursor=nope')).toMatchObject({ error: 'invalid' })
  })

  it('answers success for a member on the list who is suspended now', async () => {
    const id = await newCourse()
    const gone = await newCaller()
    await add(owner, id, gone.id)
    await setMember(gone.id, { status: 'suspended' })
    expect(await add(owner, id, gone.id)).toEqual({ success: true, data: {} })
  })

  it('removes, blocks joining again, and lets the owner add back', async () => {
    const id = await publishedCourse()
    expect((await learner.client.rpc('join_course', { p_course: id })).error).toBeNull()
    for (let i = 0; i < 2; i++) expect(await remove(owner, id, learner.id)).toEqual({ success: true, data: {} })
    expect(await remove(owner, id, crypto.randomUUID())).toEqual({ success: true, data: {} })
    expect((await members(owner, id)).data.items).toEqual([])
    expect((await learner.client.rpc('join_course', { p_course: id })).error?.code).toBe('ON030')
    expect((await add(owner, id, learner.id)).success).toBe(true)
    expect((await members(owner, id)).data.items).toMatchObject([{ id: learner.id }])
  })

  it('lets only the owner or an admin do any of it', async () => {
    const id = await publishedCourse()
    const revoked = await newCaller({ is_admin: true })
    await setMember(revoked.id, { is_admin: false })
    await add(owner, id, learner.id)
    await add(owner, id, revoked.id)
    const tasks = [
      (who: Caller) => find(who, id, tag),
      (who: Caller) => members(who, id),
      (who: Caller) => add(who, id, other.id),
      (who: Caller) => remove(who, id, learner.id),
      (who: Caller) => ask(who, id),
    ]
    for (const task of tasks) {
      for (const who of [learner, revoked]) expect(await task(who)).toEqual({ success: false, error: 'forbidden' })
      expect(await task(other)).toEqual({ success: false, error: 'not_found' })
    }
    expect((await members(owner, id)).data.items).toHaveLength(2)
  })

  it("lets an admin do each of them on another member's course", async () => {
    const id = await publishedCourse()
    expect((await find(admin, id, tag)).data.items).toMatchObject([{ id: learner.id, added: false }])
    expect(await add(admin, id, learner.id)).toEqual({ success: true, data: {} })
    expect((await members(admin, id)).data.items).toMatchObject([{ id: learner.id }])
    expect(await remove(admin, id, learner.id)).toEqual({ success: true, data: {} })
    expect((await members(owner, id)).data.items).toEqual([])
    expect((await ask(admin, id)).data).toMatchObject({ owned: false, opening: { state: 'waiting' } })
  })
})

describe('ask to open', () => {
  it('waits, keeps its place on a repeat, and asks again after a decline', async () => {
    const id = await publishedCourse()
    expect((await ask(owner, id)).data.opening).toEqual({ state: 'waiting', note: null })
    const first = (await stored('courses', { id }))!.public_requested_at
    expect((await ask(owner, id)).data.opening).toEqual({ state: 'waiting', note: null })
    expect((await stored('courses', { id }))!.public_requested_at).toBe(first)
    await update(
      'courses',
      { id },
      { public_declined_at: new Date().toISOString(), public_declined_by: admin.id, public_decline_note: 'Why' },
    )
    expect((await ask(owner, id)).data.opening).toEqual({ state: 'waiting', note: null })
  })

  it('refuses with what to do first', async () => {
    const disabled = {
      status: 'disabled',
      disabled_at: new Date().toISOString(),
      disabled_by: admin.id,
      disable_note: 'x',
    }
    for (const [state, say] of [
      [{}, 'Publish it first'],
      [{ status: 'unpublished' }, 'Publish it first'],
      [disabled, 'An admin enables it first'],
      [{ status: 'published', audience: 'everyone' }, 'open to everyone already'],
    ] as const) {
      const answer = await ask(owner, await newCourse(state))
      expect(answer).toMatchObject({ error: 'conflict', issues: [{ field: 'status' }] })
      expect(answer.issues![0]!.message).toContain(say)
    }
  })

  it('takes an empty body only', async () => {
    const id = await publishedCourse()
    expect(await call(owner, openingRoute, 'POST', { id }, { no: 1 })).toMatchObject({ error: 'invalid' })
  })
})
