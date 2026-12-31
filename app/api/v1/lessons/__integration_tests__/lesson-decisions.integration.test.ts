import { describe, expect, it, vi } from 'vitest'
import { POST as approveRoute } from '@/app/api/v1/lessons/[id]/approve/route'
import { POST as copyRoute } from '@/app/api/v1/lessons/[id]/copy/route'
import { POST as declineRoute } from '@/app/api/v1/lessons/[id]/decline/route'
import { POST as removeRoute } from '@/app/api/v1/lessons/[id]/remove/route'
import { GET as showRoute, PUT as saveRoute } from '@/app/api/v1/lessons/[id]/route'
import { POST as shareRoute } from '@/app/api/v1/lessons/[id]/share/route'
import { POST as createRoute } from '@/app/api/v1/lessons/route'
import { GET as reviewsRoute } from '@/app/api/v1/reviews/route'
import { startLessonUpdate } from '@/features/lessons/services/lesson-sharing'
import {
  lessonTree,
  newCaller,
  newFlashcard,
  newReference,
  publish,
  setMember,
  share,
  stored,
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

async function call(caller: Caller, route: Handler, method: string, id: string, body?: unknown) {
  const { data } = await caller.client.auth.getSession()
  const request = new Request('http://onda.test/api/v1', {
    method,
    headers: { Authorization: `Bearer ${data.session!.access_token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const response = await route(request, { params: Promise.resolve({ id }) })
  return { status: response.status, ...((await response.json()) as Answer) }
}

const reviews = (who: Caller) => call(who, reviewsRoute, 'GET', '')
const show = (who: Caller, id: string) => call(who, showRoute, 'GET', id)
const approve = (who: Caller, id: string, version: number) => call(who, approveRoute, 'POST', id, { version })
const decline = (who: Caller, id: string, version: number, note: unknown) =>
  call(who, declineRoute, 'POST', id, { version, note })
const remove = (who: Caller, id: string) => call(who, removeRoute, 'POST', id, {})
const copy = (who: Caller, id: string) => call(who, copyRoute, 'POST', id, {})

const [author, other, admin, revoked, suspended] = await Promise.all([
  newCaller({ display_name: 'Author of lessons' }),
  newCaller(),
  newCaller({ is_admin: true }),
  newCaller({ is_admin: true }),
  newCaller(),
])
await setMember(revoked.id, { is_admin: false })
await setMember(suspended.id, { status: 'suspended' })

const draft = () => lessonTree({ authorId: author.id })
const waiting = () => lessonTree({ authorId: author.id, shared: true })
const published = () => lessonTree({ authorId: author.id, shared: true, publishedBy: admin.id })

const row = (id: string) => stored('lessons', { id }) as Promise<Row>
const versionOf = async (id: string) => (await row(id)).version as number

// A published lesson of the author with its open update, saved and not yet sent.
async function updated() {
  const t = await published()
  const started = await startLessonUpdate(author.client, author.id, t.lessonId)
  if (!started.success) throw new Error(started.error)
  return { lessonId: t.lessonId, updateId: started.data.id }
}
async function send(updateId: string) {
  const p_version = await versionOf(updateId)
  const { data, error } = await author.client.rpc('share_lesson', { p_lesson: updateId, p_version })
  expect([data, error]).toEqual(['submitted', null])
}

const notAdmin = { status: 403, success: false, error: 'not_admin' }
const notFound = { status: 404, success: false, error: 'not_found' }
const forbidden = { status: 403, success: false, error: 'forbidden' }
const conflict = (field: string) => ({ status: 409, success: false, error: 'conflict', issues: [{ field }] })

describe('reviews', () => {
  it('lists a waiting lesson and a sent update for an admin only', async () => {
    const t = await waiting()
    const u = await updated()
    await send(u.updateId)
    const answer = await reviews(admin)
    expect(answer.data.next).toBeNull()
    const mine = (answer.data.items as Row[]).filter((i) => i.id === t.lessonId || i.id === u.updateId)
    const item = (id: string, isUpdate: boolean) => ({
      id,
      title: 'Lesson',
      author: 'Author of lessons',
      sentAt: expect.any(String),
      update: isUpdate,
    })
    expect(mine).toEqual(expect.arrayContaining([item(t.lessonId, false), item(u.updateId, true)]))
    expect(mine).toHaveLength(2)
    for (const who of [author, revoked]) expect(await reviews(who)).toEqual(notAdmin)
  })
})

describe('showing a lesson', () => {
  it('gives an admin a waiting lesson and a sent update with every part', async () => {
    const t = await waiting()
    await newFlashcard(t.lessonId)
    const referenceId = await newReference(t.lessonId)
    const answer = await show(admin, t.lessonId)
    expect(answer.data).toMatchObject({
      id: t.lessonId,
      version: await versionOf(t.lessonId),
      status: 'waiting',
      flashcards: [{ front: 'Front 1', back: 'Back 1' }],
      notes: [{ id: t.sourceId, text: 'Note' }],
      references: [{ id: referenceId, title: 'T', text: 'Body' }],
    })
    expect(answer.data.activities[1].questions[0].choices.map((c: Row) => c.correct)).toEqual([true, false])

    const u = await updated()
    await send(u.updateId)
    const sent = await show(admin, u.updateId)
    expect(sent.data).toMatchObject({
      id: u.updateId,
      updates: u.lessonId,
      version: await versionOf(u.updateId),
      notes: [{ text: 'Note' }],
    })
    expect(sent.data.activities[1].questions[0].choices[0].correct).toBe(true)
  })

  it('hides an unsent draft from an admin, and a shared or published lesson from a member', async () => {
    const u = await updated()
    for (const id of [(await draft()).lessonId, u.updateId]) expect(await show(admin, id)).toEqual(notFound)
    for (const id of [(await waiting()).lessonId, (await published()).lessonId]) {
      for (const who of [other, revoked]) expect(await show(who, id)).toEqual(notFound)
      expect((await show(author, id)).data).toMatchObject({ id })
    }
  })

  it('gives an admin no way to take or change the lesson of another', async () => {
    const id = (await waiting()).lessonId
    const before = await row(id)
    const created = await call(admin, createRoute, 'POST', '', { id })
    expect(created).toEqual({ status: 409, success: false, error: 'conflict' })
    const version = await versionOf(id)
    expect(await call(admin, saveRoute, 'PUT', id, { version, title: 'Taken' })).toEqual(notFound)
    expect(await call(admin, shareRoute, 'POST', id, {})).toEqual(notFound)
    expect(await row(id)).toEqual(before)
  })
})

describe('approving', () => {
  it('publishes the version that the admin read, once', async () => {
    const id = (await waiting()).lessonId
    const version = await versionOf(id)
    expect(await approve(author, id, version)).toEqual(notAdmin)
    expect(await approve(revoked, id, version)).toEqual(notAdmin)
    const before = await row(id)
    expect(await approve(admin, id, version + 1)).toMatchObject(conflict('version'))
    expect(await row(id)).toEqual(before)
    expect((await approve(admin, id, version)).data).toEqual({ status: 'published', path: `/lessons/${id}` })
    expect((await row(id)).status).toBe('published')
    expect(await approve(admin, id, await versionOf(id))).toMatchObject(conflict('id'))
  })

  it('answers the path of the lesson that a sent update changes', async () => {
    const u = await updated()
    await send(u.updateId)
    const answer = await approve(admin, u.updateId, await versionOf(u.updateId))
    expect(answer.data).toEqual({ status: 'published', path: `/lessons/${u.lessonId}` })
  })
})

describe('declining', () => {
  it('stores the trimmed note of 1 to 500 characters', async () => {
    const id = (await waiting()).lessonId
    const version = await versionOf(id)
    expect(await decline(author, id, version, 'No')).toEqual(notAdmin)
    for (const note of ['', '  ', 'x'.repeat(501), undefined])
      expect(await decline(admin, id, version, note)).toMatchObject({
        status: 422,
        error: 'invalid',
        issues: [{ field: 'note' }],
      })
    const before = await row(id)
    expect(await decline(admin, id, version + 1, 'No')).toMatchObject(conflict('version'))
    expect(await row(id)).toEqual(before)
    // An emoji is one character.
    const note = '🐙'.repeat(500)
    const answer = await decline(admin, id, version, ` ${note} `)
    expect(answer.data).toEqual({ status: 'declined', path: `/lessons/${id}` })
    expect((await row(id)).decline_note).toBe(note)
  })
})

describe('removing', () => {
  const isDeleted = async (id: string) => (await row(id)).is_deleted

  it('lets an admin remove the shared and published lesson of another', async () => {
    for (const t of [await waiting(), await published()]) {
      expect(await remove(admin, t.lessonId)).toEqual({ status: 200, success: true, data: {} })
      expect(await isDeleted(t.lessonId)).toBe(true)
    }
  })

  it('lets an author remove their own shared lesson and no published one', async () => {
    const shared = (await waiting()).lessonId
    expect((await remove(author, shared)).success).toBe(true)
    expect(await isDeleted(shared)).toBe(true)
    const id = (await published()).lessonId
    expect(await remove(author, id)).toMatchObject({ ...forbidden, issues: [{ field: 'id' }] })
    expect(await isDeleted(id)).toBe(false)
  })

  it('refuses another member, by what they can read', async () => {
    const readable = (await published()).lessonId
    const hidden = (await waiting()).lessonId
    for (const who of [other, revoked]) {
      expect(await remove(who, readable)).toEqual(forbidden)
      expect(await remove(who, hidden)).toEqual(notFound)
    }
    expect((await remove(suspended, readable)).status).toBe(401)
    for (const id of [readable, hidden]) expect(await isDeleted(id)).toBe(false)
    for (const id of ['nope', crypto.randomUUID()]) expect(await remove(admin, id)).toEqual(notFound)
  })

  it('leaves a draft', async () => {
    const id = (await draft()).lessonId
    expect(await remove(author, id)).toMatchObject(conflict('id'))
    expect(await isDeleted(id)).toBe(false)
  })

  it('takes the open update with the lesson', async () => {
    const u = await updated()
    expect((await remove(admin, u.lessonId)).success).toBe(true)
    const left = await stored('lessons', { id: u.updateId })
    expect(left === null || left.is_deleted === true).toBe(true)
  })
})

describe('copying', () => {
  // Every part without its own ids, which a copy replaces.
  const content = (lesson: Row) =>
    JSON.parse(
      JSON.stringify(
        [lesson.title, lesson.goal, lesson.language, lesson.activities, lesson.flashcards, lesson.notes],
        (key, value) => (key === 'id' ? undefined : value),
      ),
    )

  it('gives the author a new draft with the same content', async () => {
    for (const publishedBy of [undefined, admin.id]) {
      const t = await draft()
      await newFlashcard(t.lessonId)
      await share(t.lessonId)
      if (publishedBy) await publish(t.lessonId, publishedBy)
      const source = (await show(author, t.lessonId)).data
      const answer = await copy(author, t.lessonId)
      expect(answer.data).toMatchObject({ status: 'draft', updates: null })
      expect(answer.data.id).not.toBe(t.lessonId)
      expect(content(answer.data)).toEqual(content(source))
    }
  })

  it('copies no draft, and nothing of another member', async () => {
    expect(await copy(author, (await draft()).lessonId)).toMatchObject(conflict('id'))
    const id = (await published()).lessonId
    for (const who of [other, admin]) expect(await copy(who, id)).toEqual(notFound)
  })
})
