import postgres from 'postgres'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { may } from '@/server/agents/definitions'
import { gatesOf, runAgent } from '@/server/agents/run'
import { runTool } from '@/server/agents/tool'
import { tools } from '@/server/agents/tools'
import { fakeEmbedding, startFakeModel, type FakeModel } from '@/tests/support/fake-model'
import { messagesOf, newThread, runOf, scriptText } from '@/tests/support/agents'
import { newCaller, type Caller } from '@/tests/support/onda-db'
import { piece, transcriptLesson } from '@/tests/support/passages'
import { localStack } from '@/tests/support/stack'

const sql = postgres(localStack().dbUrl, { max: 4 })
// Only pieces made by this model take part in a search, so the pieces below are the whole index of these searches.
const model = `openai-compatible:it-${crypto.randomUUID()}`
let fake: FakeModel
let admin: Caller
let member: Caller
let published: { lessonId: string; videoId: string }
let draft: { lessonId: string }
let sharedLesson: { lessonId: string }
const ids: Record<string, string> = {}
const openText = `Open questions begin with what or how ${crypto.randomUUID().slice(0, 8)}.`

const call = (
  key: 'search_lessons' | 'read_lesson_part',
  who: Caller,
  input: unknown,
  loaded = new Set(['find-in-lessons']),
) =>
  runTool(tools[key]!, input, {
    sql,
    member: { id: who.id, isAdmin: false },
    agent: may,
    conversation: { lessonId: null, context: { step: 'home' } },
    loaded,
    gates: gatesOf(may),
    calls: 0,
  })
type Piece = { ref: string; lesson: string; kind: string; start?: number; text: string }
const pieces = (outcome: Awaited<ReturnType<typeof call>>) => {
  if (!outcome.ok) throw new Error(`${outcome.code}`)
  return (outcome.value as { pieces: Piece[] }).pieces
}

beforeAll(async () => {
  fake = await startFakeModel()
  ;[admin, member] = await Promise.all([newCaller({ is_admin: true }), newCaller()])
  published = await transcriptLesson({ title: `Published ${crypto.randomUUID()}`, publishedBy: admin.id })
  draft = await transcriptLesson({ title: 'Draft lesson' })
  sharedLesson = await transcriptLesson({ title: 'Shared lesson', shared: true })
  const add = async (lessonId: string, name: string, position: number, text: string, extra = {}) => {
    ids[name] = (
      await piece(lessonId, model, { position, text, embedding: JSON.stringify(fakeEmbedding(text)), ...extra })
    ).id as string
  }
  await add(published.lessonId, 'one', 1, 'First piece of the lesson.')
  await add(published.lessonId, 'two', 2, openText)
  await add(published.lessonId, 'three', 3, 'Third piece, after the open one.', {
    kind: 'transcript',
    activity_id: published.videoId,
    start_seconds: 40.5,
  })
  await add(draft.lessonId, 'draft', 1, openText)
  await add(sharedLesson.lessonId, 'shared', 1, openText)
})
beforeEach(() => {
  vi.stubEnv('ONDA_MODEL_EMBEDDING', model)
  vi.stubEnv('ONDA_MODEL_BASE_URL', fake.baseUrl)
})
afterEach(() => {
  vi.unstubAllEnvs()
  fake.requests.length = 0
})
afterAll(async () => {
  await fake.close()
  await sql.end()
})

describe('search_lessons', () => {
  it('returns a published piece with its lesson title and a reference, and nothing of a draft with the same words', async () => {
    const found = pieces(await call('search_lessons', member, { question: openText }))
    expect(found[0]).toEqual({
      ref: ids.two,
      lesson: expect.stringMatching(/^Published /),
      kind: 'summary',
      text: openText,
    })
    expect(found.map((p) => p.ref)).not.toContain(ids.draft)
    // A shared lesson is not listed or searched until it is published (E11-REQ-15).
    expect(found.map((p) => p.ref)).not.toContain(ids.shared)
    expect(JSON.stringify(found)).not.toContain('Draft lesson')
  })

  it('names where a transcript piece starts, in seconds', async () => {
    const found = pieces(await call('search_lessons', member, { question: 'Third piece, after the open one.' }))
    expect(found[0]).toMatchObject({ ref: ids.three, kind: 'transcript', start: 40.5 })
  })

  it('returns at most five pieces', async () => {
    const lesson = await transcriptLesson({ publishedBy: admin.id })
    for (let i = 1; i <= 7; i++)
      await piece(lesson.lessonId, model, {
        position: i,
        text: `Crowded ${i}.`,
        embedding: JSON.stringify(fakeEmbedding('Crowded')),
      })
    expect(pieces(await call('search_lessons', member, { question: 'Crowded' }))).toHaveLength(5)
  })

  it('reports that it is unavailable with no embedding model, as a result and with no request', async () => {
    vi.stubEnv('ONDA_MODEL_EMBEDDING', '')
    expect(await call('search_lessons', member, { question: openText })).toEqual({
      ok: true,
      value: { unavailable: true },
    })
    expect(fake.requests).toEqual([])
  })

  it('takes a question and nothing else', async () => {
    expect(await call('search_lessons', member, { question: '' })).toMatchObject({
      ok: false,
      code: 'invalid_arguments',
    })
    expect(await call('search_lessons', member, { question: 'x', lesson_id: crypto.randomUUID() })).toMatchObject({
      ok: false,
      code: 'invalid_arguments',
    })
  })
})

describe('read_lesson_part', () => {
  it('returns the piece with the pieces before and after it, in order', async () => {
    expect(pieces(await call('read_lesson_part', member, { ref: ids.two })).map((p) => p.ref)).toEqual([
      ids.one,
      ids.two,
      ids.three,
    ])
    expect(pieces(await call('read_lesson_part', member, { ref: ids.one })).map((p) => p.ref)).toEqual([
      ids.one,
      ids.two,
    ])
    expect(pieces(await call('read_lesson_part', member, { ref: ids.three })).map((p) => p.ref)).toEqual([
      ids.two,
      ids.three,
    ])
  })

  it('gives each piece its lesson title and kind, and a start for a transcript piece', async () => {
    const part = pieces(await call('read_lesson_part', member, { ref: ids.three }))
    expect(part.every((p) => p.lesson.startsWith('Published '))).toBe(true)
    expect(part.at(-1)).toMatchObject({ kind: 'transcript', start: 40.5, text: 'Third piece, after the open one.' })
  })

  it('does not find a piece of a draft or a shared lesson, a made-up reference or a malformed one', async () => {
    for (const ref of [ids.draft!, ids.shared!, crypto.randomUUID(), 'not-a-uuid', '', "' or 1=1 --"]) {
      expect(await call('read_lesson_part', member, { ref }), ref).toMatchObject({ ok: false, code: 'not_found' })
    }
  })

  it('does not find a piece for a member who is not active', async () => {
    const suspended = await newCaller({ status: 'suspended' })
    expect(await call('read_lesson_part', suspended, { ref: ids.two })).toMatchObject({ ok: false, code: 'not_found' })
  })
})

describe('the skill find-in-lessons', () => {
  it('gates both tools until it is loaded, and allows them after', async () => {
    for (const [key, input] of [
      ['search_lessons', { question: openText }],
      ['read_lesson_part', { ref: ids.two }],
    ] as const) {
      const before = await call(key, member, input, new Set())
      expect(before).toMatchObject({ ok: false, code: 'skill_not_loaded' })
      expect(before.ok === false && before.message).toContain('find-in-lessons')
      expect(await call(key, member, input)).toMatchObject({ ok: true })
    }
  })

  it('works in a conversation with no lesson, where the lesson tools say there is none', async () => {
    const agent = { ...may, maxSteps: 12 }
    const { runId, conversationId } = await newThread(member.id, {
      run: { agent_key: 'may' },
      text: scriptText({
        tools: [
          { name: 'search_lessons', input: { question: openText } },
          { name: 'load_skill', input: { name: 'find-in-lessons' } },
          { name: 'search_lessons', input: { question: openText } },
          { name: 'get_lesson', input: {} },
        ],
        reply: 'done',
      }),
    })
    vi.stubEnv('ONDA_MODEL_DIALOGUE', 'scripted')
    await runAgent(sql, runId, { retryCount: 0, retryLimit: 2, agents: { may: agent }, tools })
    expect(await runOf(member, runId)).toMatchObject({ status: 'completed' })
    const steps =
      await sql`select key, error_code from public.agent_run_steps where run_id = ${runId} and kind = 'tool_call' order by position`
    expect(steps.map((s) => [s.key, s.error_code])).toEqual([
      ['search_lessons', 'skill_not_loaded'],
      ['search_lessons', null],
      ['get_lesson', 'no_lesson'],
    ])
    expect((await messagesOf(member, conversationId)).length).toBeGreaterThan(2)
  })
})
