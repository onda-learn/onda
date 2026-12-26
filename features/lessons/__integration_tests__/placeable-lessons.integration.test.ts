import { beforeAll, describe, expect, it, vi } from 'vitest'
import { GET } from '@/app/api/v1/lessons/placeable/route'
import { draftLesson, newCaller, publish, share, update, type Caller } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

vi.mock('server-only', () => ({}))
const stack = localStack()
process.env.SUPABASE_URL = stack.url
process.env.SUPABASE_PUBLISHABLE_KEY = stack.publishableKey
process.env.SUPABASE_SECRET_KEY = stack.secretKey

type Page = { items: { id: string; title: string; status: string }[]; next: string | null }
type Answer = { success: boolean; data?: Page; error?: string }

const list = async (who: Caller | null, query: Record<string, string> = {}) => {
  const token = who && (await who.client.auth.getSession()).data.session!.access_token
  const request = new Request(`http://onda.test/api/v1/lessons/placeable?${new URLSearchParams(query)}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  return (await (await GET(request)).json()) as Answer
}

// A word of this run keeps the lessons of other tests out of the answer.
const mark = crypto.randomUUID().slice(0, 8)
let owner: Caller
let other: Caller
const ids: Record<string, string> = {}

async function lesson(name: string, by: Caller, status: 'draft' | 'shared' | 'published', title = `${mark} ${name}`) {
  const id = await draftLesson({ created_by: by.id, title })
  if (status !== 'draft') await share(id)
  if (status === 'published') await publish(id, by.id)
  ids[name] = id
}

beforeAll(async () => {
  ;[owner, other] = await Promise.all([newCaller(), newCaller()])
  await lesson('theirs-published', other, 'published', `${mark} Đèn biển`)
  await lesson('theirs-shared', other, 'shared')
  await lesson('theirs-draft', other, 'draft')
  expect((await owner.client.rpc('accept_lesson_share', { p_lesson: ids['theirs-shared'] })).error).toBeNull()
  await lesson('own-published', owner, 'published')
  await lesson('own-shared', owner, 'shared')
  await lesson('own-draft', owner, 'draft')
  await lesson('own-declined', owner, 'shared')
  await update(
    'lessons',
    { id: ids['own-declined'] },
    { declined_at: new Date().toISOString(), declined_by: other.id, decline_note: 'Not yet' },
  )
  await lesson('own-deleted', owner, 'published')
  await update('lessons', { id: ids['own-deleted'] }, { is_deleted: true })
})

describe('the lessons that a member may place in a course', () => {
  it('are the published ones and their own shared ones, newest first', async () => {
    // The other member's shared lesson is readable, so only the list's own rule keeps it out.
    expect((await owner.client.from('lessons').select('id').eq('id', ids['theirs-shared'])).data).toHaveLength(1)
    expect((await list(owner, { search: mark })).data).toEqual({
      items: [
        { id: ids['own-declined'], title: `${mark} own-declined`, status: 'declined' },
        { id: ids['own-shared'], title: `${mark} own-shared`, status: 'waiting' },
        { id: ids['own-published'], title: `${mark} own-published`, status: 'published' },
        { id: ids['theirs-published'], title: `${mark} Đèn biển`, status: 'published' },
      ],
      next: null,
    })
  })

  it('are found by a part of the title, without case or accents', async () => {
    const found = await list(owner, { search: `${mark.toUpperCase()} DEN` })
    expect(found.data?.items.map((l) => l.id)).toEqual([ids['theirs-published']])
  })

  it('continue after the cursor of the page before', async () => {
    const after = async (name: string) => {
      const { data } = await owner.client.from('lessons').select('created_at').eq('id', ids[name]).single()
      return Buffer.from(JSON.stringify([data!.created_at, ids[name]])).toString('base64url')
    }
    const rest = await list(owner, { search: mark, cursor: await after('own-published') })
    expect(rest.data?.items.map((l) => l.id)).toEqual([ids['theirs-published']])
    expect(await list(owner, { cursor: 'no' })).toMatchObject({ success: false, error: 'invalid' })
  })

  it('need a member', async () => {
    expect(await list(null)).toEqual({ success: false, error: 'unauthenticated' })
  })
})
