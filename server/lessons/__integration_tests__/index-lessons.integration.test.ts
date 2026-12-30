import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import postgres from 'postgres'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { startFakeModel, type FakeModel, type FakeReply } from '@/tests/support/fake-model'
import { draftLesson, insert, lessonTree, newCaller, publish, update, type Caller } from '@/tests/support/onda-db'
import { piece, transcriptLesson } from '@/tests/support/passages'
import { localStack } from '@/tests/support/stack'
import { indexLessons } from '../index-lessons.ts'
import { searchLessons } from '../search-lessons.ts'

const sql = postgres(localStack().dbUrl, { max: 2 })
let admin: Caller
let fake: FakeModel
// A request that holds this text gets an error.
let failOn: string | null = null
// Runs while the first request is answered.
let during: (() => Promise<unknown>) | null = null
beforeAll(async () => {
  admin = await newCaller({ is_admin: true })
  fake = await startFakeModel(async (request): Promise<FakeReply> => {
    await during?.()
    return failOn && request.body.input?.some((t) => t.includes(failOn!)) ? { status: 500 } : {}
  })
})
afterAll(async () => {
  await fake.close()
  await sql.end()
})
afterEach(() => {
  failOn = null
  during = null
  fake.requests.length = 0
  vi.restoreAllMocks()
})

// A model name of this run: pieces of earlier runs carry other names, so they never count as made by this one.
const newModel = () => `openai-compatible:it-${crypto.randomUUID()}`
const envFor = (model: string | undefined) => ({
  NODE_ENV: 'test',
  ONDA_MODEL_BASE_URL: fake.baseUrl,
  ...(model ? { ONDA_MODEL_EMBEDDING: model } : {}),
})
const piecesOf = (lessonId: string) =>
  sql`select id, kind, position, start_seconds, text, embedding_model from public.lesson_passages where lesson_id = ${lessonId} order by position`
const lesson = (extra: Parameters<typeof transcriptLesson>[0] = {}) =>
  transcriptLesson({ publishedBy: admin.id, ...extra })

describe('indexLessons', () => {
  it('indexes the published lessons that have no pieces, and leaves the others as they are', async () => {
    const model = newModel()
    const pending = await lesson({
      title: 'Pending title',
      goal: 'Pending goal',
      transcript: [
        { start: 0, text: 'First words.' },
        { start: 7, text: 'More words.' },
      ],
    })
    const done = await lesson()
    const kept = await piece(done.lessonId, model)
    const draft = await transcriptLesson()
    const shared = await transcriptLesson({ shared: true })
    const deleted = await lesson({ deleted: true })

    await indexLessons(sql, { env: envFor(model) })

    expect(
      (await piecesOf(pending.lessonId)).map((p) => ({
        kind: p.kind,
        position: p.position,
        start: p.start_seconds,
        text: p.text,
        model: p.embedding_model,
      })),
    ).toEqual([
      { kind: 'summary', position: 1, start: null, text: 'Pending title\nPending goal', model },
      { kind: 'transcript', position: 2, start: '0', text: 'First words. More words.', model },
    ])
    expect((await piecesOf(done.lessonId)).map((p) => p.id)).toEqual([kept.id])
    expect(await piecesOf(draft.lessonId)).toEqual([])
    // E11-REQ-15: a shared lesson is not indexed until it is published.
    expect(await piecesOf(shared.lessonId)).toEqual([])
    expect(await piecesOf(deleted.lessonId)).toEqual([])
  })

  it('sends no quiz, answer key, explanation or note text to the model, and stores none', async () => {
    const tree = await lessonTree()
    await update('lesson_activities', { id: tree.videoId }, { transcript: [{ start: 3, text: 'Spoken words only.' }] })
    await update(
      'lessons',
      { id: tree.lessonId },
      { status: 'published', published_at: new Date().toISOString(), published_by: admin.id },
    )
    await indexLessons(sql, { env: envFor(newModel()) })
    const stored = (await piecesOf(tree.lessonId)).map((p) => p.text)
    expect(stored).toEqual(['Lesson\nGoal', 'Spoken words only.'])
    const sent = fake.requests.flatMap((r) => r.body.input ?? [])
    expect(sent).toContain('Spoken words only.')
    for (const text of ['Pick one', 'Yes', 'No', 'Note']) expect(sent).not.toContain(text)
  })

  it('stores the references of a lesson and no note text, so a search finds only the reference', async () => {
    const tree = await lessonTree()
    const source = (kind: string, content: object) =>
      insert('lesson_sources', { lesson_id: tree.lessonId, kind, content })
    const [wanted, secret] = [`zebra ${crypto.randomUUID()}`, `walrus ${crypto.randomUUID()}`]
    await source('note', { text: secret })
    await source('reference', { title: 'Background', text: wanted })
    await publish(tree.lessonId, admin.id)
    const env = envFor(newModel())
    await indexLessons(sql, { env })
    const stored = await piecesOf(tree.lessonId)
    expect(stored.map((p) => [p.kind, p.text])).toEqual([
      ['summary', 'Lesson\nGoal'],
      ['reference', `Background\n${wanted}`],
    ])
    const sent = fake.requests.flatMap((r) => r.body.input ?? []).join('\n')
    expect(sent).toContain(wanted)
    expect(sent).not.toContain(secret)
    const reader = await newCaller()
    const search = async (question: string) => {
      const found = await searchLessons(sql, reader.id, question, { env, limit: 20 })
      if (!found.ok) throw new Error('unavailable')
      return found.hits
    }
    expect((await search(wanted))[0]).toMatchObject({ lessonId: tree.lessonId, kind: 'reference' })
    expect((await search(secret)).filter((h) => h.text.includes(secret))).toEqual([])
  })

  it('makes one slide piece for each slide, and none from a quiz answer', async () => {
    const lessonId = await draftLesson({ title: 'Deck lesson', goal: 'Deck goal' })
    const id = () => crypto.randomUUID()
    const slides = [
      { id: id(), layout: 'title', title: 'Welcome', subtitle: 'Start here' },
      { id: id(), layout: 'points', title: 'Why', points: ['One reason', 'Another reason'] },
    ]
    const deckId = (
      await insert('lesson_activities', { lesson_id: lessonId, kind: 'slides', position: 1, content: { slides } })
    ).id as string
    const quizId = (await insert('lesson_activities', { lesson_id: lessonId, kind: 'quiz', position: 2 })).id as string
    await insert('quiz_questions', {
      activity_id: quizId,
      lesson_id: lessonId,
      kind: 'single_choice',
      position: 1,
      content: {
        prompt: 'Secret prompt',
        choices: [
          { id: id(), text: 'Secret choice' },
          { id: id(), text: 'Other' },
        ],
      },
    })
    await publish(lessonId, admin.id)

    await indexLessons(sql, { env: envFor(newModel()) })

    const stored = await piecesOf(lessonId)
    expect(stored.map((p) => [p.kind, p.text])).toEqual([
      ['summary', 'Deck lesson\nDeck goal'],
      ['slide', 'Welcome\nStart here'],
      ['slide', 'Why\nOne reason\nAnother reason'],
    ])
    const [rows] = await Promise.all([
      sql`select activity_id, start_seconds from public.lesson_passages where lesson_id = ${lessonId} and kind = 'slide'`,
    ])
    expect(rows.every((r) => r.activity_id === deckId && r.start_seconds === null)).toBe(true)
    expect(stored.map((p) => p.text).join('\n')).not.toMatch(/Secret/)
  })

  it('goes on after one lesson fails, and indexes it on the next run without touching the others', async () => {
    const model = newModel()
    const token = `fail-${crypto.randomUUID()}`
    const good = await lesson({ title: `good ${crypto.randomUUID()}` })
    const bad = await lesson({ title: token })
    const alsoGood = await lesson({ title: `good ${crypto.randomUUID()}` })
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})

    failOn = token
    const first = await indexLessons(sql, { env: envFor(model) })
    expect(first.failed).toBeGreaterThanOrEqual(1)
    expect(await piecesOf(bad.lessonId)).toEqual([])
    const firstIds = [await piecesOf(good.lessonId), await piecesOf(alsoGood.lessonId)].map((rows) =>
      rows.map((r) => r.id),
    )
    expect(firstIds.every((ids) => ids.length === 2)).toBe(true)
    // The log names the lesson and a code, never its text.
    expect(errors.mock.calls.flat().join('\n')).toContain(bad.lessonId)
    expect(errors.mock.calls.flat().join('\n')).not.toContain(token)

    failOn = null
    await indexLessons(sql, { env: envFor(model) })
    expect((await piecesOf(bad.lessonId)).length).toBe(2)
    expect(
      [await piecesOf(good.lessonId), await piecesOf(alsoGood.lessonId)].map((rows) => rows.map((r) => r.id)),
    ).toEqual(firstIds)
  })

  it('indexes every lesson again, and replaces its pieces whole, when the model name changes', async () => {
    const first = newModel()
    const a = await lesson({
      transcript: [
        { start: 0, text: 'One.' },
        { start: 4, text: 'Two.' },
      ],
    })
    const b = await lesson()
    await indexLessons(sql, { env: envFor(first) })
    const before = (await piecesOf(a.lessonId)).map((p) => p.id)

    const second = newModel()
    await indexLessons(sql, { env: envFor(second) })
    for (const l of [a, b]) {
      const rows = await piecesOf(l.lessonId)
      expect(rows.map((r) => r.embedding_model)).toEqual(rows.map(() => second))
      expect(rows.map((r) => r.position)).toEqual(rows.map((_, i) => i + 1))
    }
    expect((await piecesOf(a.lessonId)).map((p) => p.id)).not.toEqual(before)
    expect(await piecesOf(a.lessonId)).toHaveLength(2)
  })

  it('leaves out a retired step', async () => {
    const retired = await lesson()
    await sql`update public.lesson_activities set retired_at = now() where id = ${retired.videoId}`
    await indexLessons(sql, { env: envFor(newModel()) })
    expect((await piecesOf(retired.lessonId)).map((p) => p.kind)).toEqual(['summary'])
  })

  it('writes nothing for a lesson that an update changed while it was embedded', async () => {
    const changing = await lesson({ title: `changing ${crypto.randomUUID()}` })
    let changed = false
    during = async () => {
      if (changed) return
      const sent = fake.requests.flatMap((r) => r.body.input ?? [])
      if (!sent.some((t) => t.includes('changing '))) return
      changed = true
      await sql`update public.lessons set edition = edition + 1 where id = ${changing.lessonId}`
    }
    const model = newModel()
    await indexLessons(sql, { env: envFor(model) })
    expect(changed).toBe(true)
    expect(await piecesOf(changing.lessonId)).toEqual([])
    await indexLessons(sql, { env: envFor(model) })
    expect((await piecesOf(changing.lessonId)).length).toBe(2)
  })

  it('does nothing, sends no request and says so once when no embedding model is set', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const waiting = await lesson()
    const result = await indexLessons(sql, { env: envFor(undefined) })
    expect(result).toEqual({ indexed: 0, failed: 0, unavailable: true })
    expect(fake.requests).toEqual([])
    expect(await piecesOf(waiting.lessonId)).toEqual([])
    expect(log).toHaveBeenCalledTimes(1)
  })
})

describe('the index:lessons command', () => {
  const run = (env: Record<string, string | undefined>) =>
    promisify(execFile)('node', ['server/worker/index-lessons.ts'], {
      env: { ...process.env, DATABASE_URL: undefined, ONDA_MODEL_EMBEDDING: undefined, ...env },
    }).then(
      ({ stdout, stderr }) => ({ code: 0, stdout, stderr }),
      (e: { code: number; stdout: string; stderr: string }) => ({ code: e.code, stdout: e.stdout, stderr: e.stderr }),
    )

  it('indexes the lessons that wait and exits 0', async () => {
    const model = newModel()
    const waiting = await lesson()
    const out = await run({
      DATABASE_URL: localStack().dbUrl,
      ONDA_MODEL_EMBEDDING: model,
      ONDA_MODEL_BASE_URL: fake.baseUrl,
    })
    expect(out.code).toBe(0)
    expect(out.stdout).toMatch(/indexed \d+ lessons?/)
    expect((await piecesOf(waiting.lessonId)).map((p) => p.embedding_model)).toEqual([model, model])
  })

  it('exits 1 and says why when no embedding model is set, or no database is given', async () => {
    const unset = await run({ DATABASE_URL: localStack().dbUrl })
    expect(unset.code).toBe(1)
    expect(unset.stdout + unset.stderr).toContain('ONDA_MODEL_EMBEDDING')
    const noDb = await run({ ONDA_MODEL_EMBEDDING: newModel() })
    expect(noDb.code).toBe(1)
    expect(noDb.stderr).toContain('DATABASE_URL')
  })
})
