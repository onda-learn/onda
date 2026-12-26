import { describe, expect, it, vi } from 'vitest'
import { featureCourse } from '../admin-courses'
import { askToOpen, deleteCourse, moveCourse } from '../member-courses'

vi.mock('server-only', () => ({}))

const id = '00000000-0000-4000-8000-000000000001'
const row = (status: string) => ({ id, status, created_by: 'me', audience: 'invited' })
type Answer = { data: unknown; error: { code: string } | null }
const answer = (data: unknown, code?: string): Answer => ({ data, error: code ? { code } : null })

// Each query takes the next answer of its table, so a test scripts what a second request changed in between.
function stub(tables: Record<string, Answer[]>) {
  const next = (name: string) => {
    const chain: object = new Proxy(
      {},
      {
        get: (_, key) => (key === 'then' ? (done: (a: Answer) => void) => done(tables[name]!.shift()!) : () => chain),
      },
    )
    return chain
  }
  return { from: next, rpc: next } as unknown as Parameters<typeof deleteCourse>[0]
}

const loaded = () => ({
  members: [answer({ is_admin: false })],
  lectures: [answer([])],
  lecture_lessons: [answer([])],
})

describe('a repeat that overlaps the first request', () => {
  it('answers the course when the move already happened', async () => {
    const client = stub({
      ...loaded(),
      courses: [answer(row('draft')), answer(row('published')), answer(row('published'))],
      publish_course: [answer(null, 'ON030')],
    })
    expect(await moveCourse(client, 'me', id, 'published')).toMatchObject({
      success: true,
      data: { status: 'published' },
    })
  })

  it('keeps not_found when the course did not move', async () => {
    const client = stub({
      courses: [answer(row('draft')), answer(null)],
      publish_course: [answer(null, 'ON030')],
    })
    expect(await moveCourse(client, 'me', id, 'published')).toEqual({ success: false, error: 'not_found' })
  })

  const open = (extra: object = {}) => ({ ...row('published'), ...extra })

  it('answers the course when a request to open waits by now', async () => {
    const waiting = open({ public_requested_at: '2026-01-01' })
    const client = stub({
      ...loaded(),
      courses: [answer(open()), answer(waiting), answer(waiting)],
      request_public_course: [answer(null, 'ON030')],
    })
    expect(await askToOpen(client, 'me', id)).toMatchObject({ success: true, data: { opening: { state: 'waiting' } } })
  })

  it.each([
    ['unpublished', row('unpublished'), 'Publish it first'],
    ['disabled', row('disabled'), 'An admin enables it first'],
    ['open', open({ audience: 'everyone' }), 'open to everyone already'],
  ])('names the conflict of a course that is %s by the time it is asked', async (_, after, say) => {
    const client = stub({ courses: [answer(open()), answer(after)], request_public_course: [answer(null, 'ON030')] })
    expect(await askToOpen(client, 'me', id)).toMatchObject({
      error: 'conflict',
      issues: [{ field: 'status', message: expect.stringContaining(say) }],
    })
  })

  it('keeps not_found when the course is gone', async () => {
    const client = stub({ courses: [answer(open()), answer(null)], request_public_course: [answer(null, 'ON030')] })
    expect(await askToOpen(client, 'me', id)).toEqual({ success: false, error: 'not_found' })
  })

  it.each([
    ['gone', null, 'not_found'],
    ['still there', row('draft'), 'forbidden'],
  ])('answers by the course that is %s when the delete changed no row', async (_, after, error) => {
    const client = stub({ courses: [answer(row('draft')), answer([]), answer(after)] })
    expect(await deleteCourse(client, 'me', id)).toEqual({ success: false, error })
  })
})

describe('a right that goes away while a course is featured', () => {
  it.each([
    ['the trigger refuses', answer(null, '42501')],
    ['no row matches', answer([])],
  ])('answers not_admin when %s', async (_, update) => {
    const client = stub({
      members: [answer({ is_admin: true }), answer({ is_admin: false })],
      courses: [answer(row('published')), update],
    })
    expect(await featureCourse(client, 'me', id, true)).toEqual({ success: false, error: 'not_admin' })
  })
})
