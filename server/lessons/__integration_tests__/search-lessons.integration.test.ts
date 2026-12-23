import postgres from 'postgres'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { fakeEmbedding, startFakeModel, type FakeModel } from '@/tests/support/fake-model'
import { newCaller, type Caller } from '@/tests/support/onda-db'
import { piece, transcriptLesson } from '@/tests/support/passages'
import { localStack } from '@/tests/support/stack'
import { indexLessons } from '../index-lessons.ts'
import { searchLessons } from '../search-lessons.ts'

const sql = postgres(localStack().dbUrl, { max: 2 })
// Only pieces made by this model take part in a search, so the pieces below are the whole index of these searches.
const model = `openai-compatible:it-${crypto.randomUUID()}`
let fake: FakeModel
let admin: Caller
let member: Caller
let suspended: Caller
let published: { lessonId: string }
let draft: { lessonId: string }
let open: { id: string; text: string }
let closed: { id: string }
let vietnamese: { id: string }
let draftTwin: { id: string }
let sharedTwin: { id: string }

const env = { NODE_ENV: 'test', ONDA_MODEL_EMBEDDING: model, ONDA_MODEL_BASE_URL: '' }
const ask = async (caller: Caller, question: string) => {
  const found = await searchLessons(sql, caller.id, question, { env })
  if (!found.ok) throw new Error('unavailable')
  return found.hits
}

beforeAll(async () => {
  fake = await startFakeModel()
  env.ONDA_MODEL_BASE_URL = fake.baseUrl
  ;[admin, member, suspended] = await Promise.all([
    newCaller({ is_admin: true }),
    newCaller(),
    newCaller({ status: 'suspended' }),
  ])
  published = await transcriptLesson({ publishedBy: admin.id })
  draft = await transcriptLesson()
  const openText = 'Open questions begin with what or how.'
  open = {
    id: (
      await piece(published.lessonId, model, {
        position: 1,
        text: openText,
        embedding: JSON.stringify(fakeEmbedding(openText)),
      })
    ).id as string,
    text: openText,
  }
  const closedText = 'Closed questions get a yes or a no.'
  closed = {
    id: (
      await piece(published.lessonId, model, {
        position: 2,
        text: closedText,
        embedding: JSON.stringify(fakeEmbedding(closedText)),
      })
    ).id as string,
  }
  // The vector of this piece says nothing about its words, so only the text search can find it.
  vietnamese = {
    id: (
      await piece(published.lessonId, model, {
        position: 3,
        text: 'Câu hỏi mở bắt đầu bằng gì hoặc như thế nào.',
        embedding: JSON.stringify(fakeEmbedding('unrelated filler')),
      })
    ).id as string,
  }
  const sharedLesson = await transcriptLesson({ shared: true })
  sharedTwin = {
    id: (
      await piece(sharedLesson.lessonId, model, {
        position: 1,
        text: openText,
        embedding: JSON.stringify(fakeEmbedding(openText)),
      })
    ).id as string,
  }
  draftTwin = {
    id: (
      await piece(draft.lessonId, model, {
        position: 1,
        text: openText,
        embedding: JSON.stringify(fakeEmbedding(openText)),
      })
    ).id as string,
  }
})
afterAll(async () => {
  await fake.close()
  await sql.end()
})
afterEach(() => {
  fake.requests.length = 0
})

describe('searchLessons', () => {
  it('puts a piece first when asked with its own words', async () => {
    const hits = await ask(member, open.text)
    expect(hits[0]).toMatchObject({
      id: open.id,
      lessonId: published.lessonId,
      kind: 'summary',
      position: 1,
      text: open.text,
      activityId: null,
      startSeconds: null,
    })
    expect(hits[0]!.score).toBeGreaterThan(hits[1]!.score)
    expect(hits.findIndex((h) => h.id === closed.id)).toBeGreaterThan(0)
  })

  it('puts the piece first for a paraphrase whose vector is close', async () => {
    expect((await ask(member, 'begin an open question with what or how'))[0]!.id).toBe(open.id)
  })

  it('finds a Vietnamese piece when asked without accents, by words alone', async () => {
    expect((await ask(member, 'cau hoi mo bat dau bang gi'))[0]!.id).toBe(vietnamese.id)
  })

  it('returns a transcript piece with its video and start time', async () => {
    // Words no earlier run used, because the job indexes every published lesson of the shared database.
    const words = `zorblat${crypto.randomUUID().replaceAll('-', '')} quenchwick`
    const lesson = await transcriptLesson({ publishedBy: admin.id, transcript: [{ start: 83.5, text: `${words}.` }] })
    await indexLessons(sql, { env })
    const [hit] = await ask(member, words)
    expect(hit).toMatchObject({
      lessonId: lesson.lessonId,
      activityId: lesson.videoId,
      kind: 'transcript',
      startSeconds: 83.5,
      text: `${words}.`,
    })
  })

  it('returns no piece of a draft lesson to a member, though the same words are found in the published lesson', async () => {
    const ids = (await ask(member, open.text)).map((h) => h.id)
    expect(ids).toContain(open.id)
    expect(ids).not.toContain(draftTwin.id)
    // E11-REQ-15: a shared lesson is not searched until it is published.
    expect(ids).not.toContain(sharedTwin.id)
    expect((await ask(admin, open.text)).map((h) => h.id)).not.toContain(draftTwin.id)
    expect((await ask(admin, open.text)).map((h) => h.id)).not.toContain(sharedTwin.id)
  })

  it('returns nothing to a member who is not active', async () => {
    expect(await ask(suspended, open.text)).toEqual([])
  })

  it('ignores pieces made by another model', async () => {
    const found = await searchLessons(sql, member.id, open.text, {
      env: { ...env, ONDA_MODEL_EMBEDDING: `${model}-other` },
    })
    expect(found).toEqual({ ok: true, hits: [] })
  })

  it('limits the hits', async () => {
    const found = await searchLessons(sql, member.id, 'questions', { env, limit: 2 })
    expect(found.ok && found.hits.length).toBe(2)
  })

  it('reports that search is unavailable, and sends no request, when no embedding model is set', async () => {
    expect(
      await searchLessons(sql, member.id, 'anything', { env: { NODE_ENV: 'test', ONDA_MODEL_BASE_URL: fake.baseUrl } }),
    ).toEqual({ ok: false, reason: 'unavailable' })
    expect(fake.requests).toEqual([])
  })
})
