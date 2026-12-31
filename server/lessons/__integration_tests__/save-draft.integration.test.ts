import postgres from 'postgres'
import { afterAll, describe, expect, it } from 'vitest'
import { asMember } from '@/server/agents/member-sql'
import { saveDraft, type DraftParts, type QuestionInput } from '@/server/lessons/save-draft'
import { draftLesson, newCaller, service, share, stored, update } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

const sql = postgres(localStack().dbUrl, { max: 2 })
afterAll(() => sql.end())

const save = (memberId: string, lessonId: string, version: number, parts: DraftParts) =>
  saveDraft((fn) => asMember(sql, memberId, false, fn), lessonId, version, parts)
const lesson = (author: string) => draftLesson({ created_by: author, title: null, goal: null })
const questions = (n = 2): QuestionInput[] =>
  Array.from({ length: n }, (_, i) => ({
    prompt: `Question ${i + 1}`,
    choices: [
      { text: 'First', explanation: 'Why first' },
      { text: 'Second', explanation: 'Why second' },
      { text: 'Third', explanation: 'Why third' },
    ],
    correctIndex: i,
  }))
type Choice = { id: string; text: string }
type Part = {
  id: string
  question_id: string
  kind: string
  position: number
  content: { slides: unknown[]; prompt: string; choices: Choice[] }
  key: { correct_choice_id: string; explanations: Record<string, string> }
}
const rows = async (table: string, lessonId: string) =>
  ((await service.from(table).select('*').eq('lesson_id', lessonId)).data ?? []) as Part[]

describe('save_lesson_draft (E11-REQ-22, 25)', () => {
  it('saves the basics, the slides and the quiz in one call and raises the version once', async () => {
    const author = await newCaller()
    const id = await lesson(author.id)
    const done = await save(author.id, id, 1, {
      basics: { title: 'Feedback', goal: 'Give it well' },
      slides: [
        { layout: 'title', title: 'Hello' },
        { layout: 'points', title: 'Why', points: ['One'] },
      ],
      questions: questions(),
    })
    expect(done).toEqual({ success: true, data: { version: 2 } })
    expect(await stored('lessons', { id })).toMatchObject({
      title: 'Feedback',
      goal: 'Give it well',
      version: 2,
      status: 'draft',
    })
    const activities = (await rows('lesson_activities', id)).sort((a, b) => a.position - b.position)
    expect(activities.map((a) => [a.kind, a.position])).toEqual([
      ['slides', 1],
      ['quiz', 2],
    ])
    expect(activities[0]!.content.slides).toHaveLength(2)
    const qs = (await rows('quiz_questions', id)).sort((a, b) => a.position - b.position)
    const keys = await rows('quiz_question_keys', id)
    expect(qs).toHaveLength(2)
    for (const [i, q] of qs.entries()) {
      const key = keys.find((k) => k.question_id === q.id)!.key
      expect(key.correct_choice_id).toBe(q.content.choices[i]!.id)
      expect(Object.keys(key.explanations)).toHaveLength(3)
    }
  })

  it('replaces a part on its own and leaves the others', async () => {
    const author = await newCaller()
    const id = await lesson(author.id)
    await save(author.id, id, 1, {
      basics: { title: 'T', goal: 'G' },
      slides: [{ layout: 'title', title: 'Hello' }],
      questions: questions(3),
    })
    const before = await rows('quiz_questions', id)
    expect(await save(author.id, id, 2, { questions: questions(1) })).toMatchObject({
      success: true,
      data: { version: 3 },
    })
    expect(await rows('quiz_questions', id)).toHaveLength(1)
    expect(await rows('quiz_question_keys', id)).toHaveLength(1)
    expect(before).toHaveLength(3)
    expect(await save(author.id, id, 3, { slides: [{ layout: 'quote', quote: 'Q' }] })).toMatchObject({ success: true })
    expect(await stored('lessons', { id })).toMatchObject({ title: 'T', goal: 'G', version: 4 })
    expect(await rows('quiz_questions', id)).toHaveLength(1)
  })

  it('names the slides and the quiz with their first save, keeps a name it is not given, and clears one on null', async () => {
    const author = await newCaller()
    const id = await lesson(author.id)
    const names = async () =>
      ((await rows('lesson_activities', id)) as unknown as Record<string, unknown>[])
        .sort((a, b) => Number(a.position) - Number(b.position))
        .map((a) => [a.kind, a.title, a.description])
    expect(await save(author.id, id, 1, { labels: { quiz: { title: 'Too early' } } })).toMatchObject({
      error: 'invalid',
    })
    const slides = [{ layout: 'title', title: 'Hello' }]
    expect(
      await save(author.id, id, 1, {
        slides,
        questions: questions(1),
        labels: { slides: { title: 'The three steps', description: 'What to say first.' }, quiz: { title: 'Try it' } },
      }),
    ).toMatchObject({ success: true })
    expect(await names()).toEqual([
      ['slides', 'The three steps', 'What to say first.'],
      ['quiz', 'Try it', null],
    ])
    await save(author.id, id, 2, { slides })
    expect(await save(author.id, id, 3, { labels: { slides: { description: null } } })).toMatchObject({ success: true })
    expect(await names()).toEqual([
      ['slides', 'The three steps', null],
      ['quiz', 'Try it', null],
    ])
    for (const title of ['x'.repeat(81), '  '])
      expect(await save(author.id, id, 4, { labels: { quiz: { title } } })).toMatchObject({ error: 'invalid' })
    // The database holds the same limits.
    const long = await author.client
      .from('lesson_activities')
      .update({ title: 'x'.repeat(81) })
      .eq('lesson_id', id)
    expect(long.error?.code).toBe('23514')
  })

  it('sets a step optional through its label, and keeps the flag of a label without the key', async () => {
    const author = await newCaller()
    const id = await lesson(author.id)
    await save(author.id, id, 1, { slides: [{ layout: 'title', title: 'Hello' }] })
    const label = async (version: number, slides: Record<string, unknown>) => {
      const args = { p_lesson_id: id, p_version: version, p_labels: { slides } }
      expect((await author.client.rpc('save_lesson_draft', args)).error).toBeNull()
      return (await stored('lesson_activities', { lesson_id: id }))!.is_optional
    }
    expect(await label(2, { optional: true })).toBe(true)
    expect(await label(3, { title: 'T' })).toBe(true)
    expect(await label(4, { optional: false })).toBe(false)
  })

  it('keeps a question and its choices by id, in a new order', async () => {
    const author = await newCaller()
    const id = await lesson(author.id)
    await save(author.id, id, 1, { questions: questions(2) })
    const [a, b] = (await rows('quiz_questions', id)).sort((x, y) => x.position - y.position)
    const input = (q: Part): QuestionInput => ({
      id: q.id,
      prompt: q.content.prompt,
      choices: q.content.choices.map((c: Choice) => ({ id: c.id, text: c.text, explanation: 'x' })),
      correctIndex: 1,
    })
    expect(await save(author.id, id, 2, { questions: [input(b!), input(a!)] })).toMatchObject({ success: true })
    const after = (await rows('quiz_questions', id)).sort((x, y) => x.position - y.position)
    expect(after.map((q) => q.id)).toEqual([b!.id, a!.id])
  })

  it('fails with a conflict on a stale version and changes nothing', async () => {
    const author = await newCaller()
    const id = await lesson(author.id)
    await save(author.id, id, 1, { basics: { title: 'First' } })
    expect(
      await save(author.id, id, 1, { basics: { title: 'Stale' }, slides: [{ layout: 'title', title: 'S' }] }),
    ).toEqual({ success: false, error: 'conflict' })
    expect(await stored('lessons', { id })).toMatchObject({ title: 'First', version: 2 })
    expect(await rows('lesson_activities', id)).toHaveLength(0)
  })

  it('finds no draft of another member, a shared lesson, a deleted one or a missing one', async () => {
    const author = await newCaller()
    const other = await newCaller()
    const mine = await lesson(author.id)
    expect(await save(other.id, mine, 1, { basics: { title: 'Mine now' } })).toEqual({
      success: false,
      error: 'not_found',
    })
    const shared = await draftLesson({ created_by: author.id })
    await share(shared)
    expect(await save(author.id, shared, 1, { basics: { title: 'Late' } })).toEqual({
      success: false,
      error: 'not_found',
    })
    expect(await save(other.id, shared, 1, { basics: { title: 'Late' } })).toEqual({
      success: false,
      error: 'not_found',
    })
    const gone = await lesson(author.id)
    await update('lessons', { id: gone }, { is_deleted: true })
    expect(await save(author.id, gone, 1, { basics: { title: 'Late' } })).toEqual({
      success: false,
      error: 'not_found',
    })
    expect(await save(author.id, crypto.randomUUID(), 1, { basics: { title: 'x' } })).toEqual({
      success: false,
      error: 'not_found',
    })
    expect(await stored('lessons', { id: mine })).toMatchObject({ title: null, version: 1 })
  })

  it('refuses a question id that belongs to another lesson', async () => {
    const author = await newCaller()
    const a = await lesson(author.id)
    const b = await lesson(author.id)
    await save(author.id, a, 1, { questions: questions(1) })
    const [theirs] = await rows('quiz_questions', a)
    const taken = { ...questions(1)[0]!, id: theirs!.id as string }
    expect(await save(author.id, b, 1, { questions: [taken] })).toEqual({ success: false, error: 'not_found' })
    expect((await rows('quiz_questions', a))[0]!.content.prompt).toBe('Question 1')
    expect(await stored('lessons', { id: b })).toMatchObject({ version: 1 })
  })

  it('refuses content that fails the schema with the rule, and writes nothing', async () => {
    const author = await newCaller()
    const id = await lesson(author.id)
    const bad = await save(author.id, id, 1, { slides: [{ layout: 'points', title: 'T', points: [] }] })
    expect(bad).toMatchObject({ success: false, error: 'invalid' })
    expect((bad as { issues: string[] }).issues.join(' ')).toContain('points')
    expect(await stored('lessons', { id })).toMatchObject({ version: 1 })
    expect(await rows('lesson_activities', id)).toHaveLength(0)
  })

  it('puts a missing Slides activity before the Quiz that exists', async () => {
    const author = await newCaller()
    const id = await lesson(author.id)
    await save(author.id, id, 1, { questions: questions(1) })
    await save(author.id, id, 2, { slides: [{ layout: 'title', title: 'S' }] })
    expect((await rows('lesson_activities', id)).sort((a, b) => a.position - b.position).map((a) => a.kind)).toEqual([
      'slides',
      'quiz',
    ])
  })
})

const cards = async (lessonId: string) =>
  (
    (await service.from('lesson_flashcards').select('front, back').eq('lesson_id', lessonId).order('position')).data ??
    []
  ).map((c) => [c.front, c.back])
const notes = async (lessonId: string) =>
  (await service.from('lesson_sources').select('id, kind, file_id, content').eq('lesson_id', lessonId)).data ?? []

describe('save_lesson_draft flashcards and notes', () => {
  it('replaces the flashcards in order, raises the version, and removes all for an empty list', async () => {
    const author = await newCaller()
    const id = await lesson(author.id)
    await save(author.id, id, 1, { flashcards: [{ front: 'Old', back: 'o' }] })
    const flashcards = [
      { front: 'B', back: '2' },
      { front: 'A', back: '1' },
    ]
    expect(await save(author.id, id, 2, { flashcards })).toEqual({ success: true, data: { version: 3 } })
    expect(await cards(id)).toEqual([
      ['B', '2'],
      ['A', '1'],
    ])
    expect(await save(author.id, id, 3, { flashcards: [] })).toMatchObject({ success: true })
    expect(await cards(id)).toEqual([])
  })

  it('leaves slides and quiz untouched when it saves flashcards', async () => {
    const author = await newCaller()
    const id = await lesson(author.id)
    await save(author.id, id, 1, { slides: [{ layout: 'title', title: 'S' }], questions: questions(2) })
    const before = [await rows('lesson_activities', id), await rows('quiz_questions', id)]
    expect(await save(author.id, id, 2, { flashcards: [{ front: 'F', back: 'B' }] })).toMatchObject({ success: true })
    expect([await rows('lesson_activities', id), await rows('quiz_questions', id)]).toEqual(before)
  })

  it('adds a note and removes it', async () => {
    const author = await newCaller()
    const id = await lesson(author.id)
    expect(await save(author.id, id, 1, { notes: { add: 'My words' } })).toEqual({
      success: true,
      data: { version: 2 },
    })
    const [note] = await notes(id)
    expect(note).toMatchObject({ kind: 'note', file_id: null, content: { text: 'My words' } })
    expect(await save(author.id, id, 2, { notes: { remove: note!.id } })).toEqual({
      success: true,
      data: { version: 3 },
    })
    expect(await notes(id)).toEqual([])
  })

  it('refuses to remove an unknown note and saves nothing', async () => {
    const author = await newCaller()
    const id = await lesson(author.id)
    expect(await save(author.id, id, 1, { basics: { title: 'T' }, notes: { remove: crypto.randomUUID() } })).toEqual({
      success: false,
      error: 'invalid',
      issues: ['That note is not in this draft.'],
    })
    expect(await stored('lessons', { id })).toMatchObject({ title: null, version: 1 })
  })

  it('holds 3 notes at most, and takes a new one when one goes', async () => {
    const author = await newCaller()
    const id = await lesson(author.id)
    for (const version of [1, 2, 3]) await save(author.id, id, version, { notes: { add: `Note ${version}` } })
    expect(await save(author.id, id, 4, { notes: { add: 'Fourth' } })).toEqual({
      success: false,
      error: 'invalid',
      issues: ['A draft holds at most 3 notes. Remove one first.'],
    })
    expect(await notes(id)).toHaveLength(3)
    const [first] = await notes(id)
    expect(await save(author.id, id, 4, { notes: { remove: first!.id, add: 'Fourth' } })).toMatchObject({
      success: true,
    })
    expect(await notes(id)).toHaveLength(3)
  })

  it('writes no flashcard or note for a stale version, another member or a shared lesson', async () => {
    const author = await newCaller()
    const other = await newCaller()
    const id = await lesson(author.id)
    await save(author.id, id, 1, { basics: { title: 'T' } })
    const parts: DraftParts = { flashcards: [{ front: 'F', back: 'B' }], notes: { add: 'N' } }
    expect(await save(author.id, id, 1, parts)).toEqual({ success: false, error: 'conflict' })
    expect(await save(author.id, id, 1, { notes: { remove: crypto.randomUUID() } })).toEqual({
      success: false,
      error: 'conflict',
    })
    expect(await save(other.id, id, 2, parts)).toEqual({ success: false, error: 'not_found' })
    expect(await cards(id)).toEqual([])
    expect(await notes(id)).toEqual([])
    const shared = await draftLesson({ created_by: author.id })
    await share(shared)
    expect(await save(author.id, shared, 1, parts)).toEqual({ success: false, error: 'not_found' })
    expect(await cards(shared)).toEqual([])
    expect(await notes(shared)).toEqual([])
  })
})
