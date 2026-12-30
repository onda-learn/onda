import postgres from 'postgres'
import { afterAll, describe, expect, it } from 'vitest'
import { may } from '@/server/agents/definitions'
import { runTool, type Conversation } from '@/server/agents/tool'
import { tools } from '@/server/agents/tools'
import { draftLesson, insert, lessonTree, newCaller, publish, update, type Caller } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

const sql = postgres(localStack().dbUrl, { max: 2 })
afterAll(() => sql.end())

const passages = [
  { start: 0, text: 'first' },
  { start: 30, text: 'second' },
  { start: 90, text: 'third' },
  { start: 200, text: 'fourth' },
  { start: 300, text: 'fifth' },
]

// A lesson of `admin` with a Video (with a transcript, unless told otherwise) and a Quiz of one question, published or left as a draft.
async function lesson(admin: Caller, o: { transcript?: unknown[] | null; publish?: boolean } = {}) {
  const tree = await lessonTree({ authorId: admin.id })
  const transcript = o.transcript === undefined ? passages : o.transcript
  if (transcript) await update('lesson_activities', { id: tree.videoId }, { transcript })
  if (o.publish !== false) await publish(tree.lessonId, admin.id)
  return tree
}

const call = (key: string, who: Caller, input: unknown, conversation: Conversation, isAdmin = false) =>
  runTool(tools[key]!, input, {
    sql,
    member: { id: who.id, isAdmin },
    agent: may,
    conversation,
    loaded: new Set(),
    gates: new Map(),
    calls: 0,
  })
const at = (lessonId: string | null, context: Record<string, unknown> | null = null): Conversation => ({
  lessonId,
  context,
})
const starts = (outcome: Awaited<ReturnType<typeof call>>) =>
  outcome.ok ? (outcome.value as { passages: { start: number }[] }).passages.map((p) => p.start) : outcome

describe('get_lesson', () => {
  it('reads the lesson of the conversation for its learner, not a draft, and nothing when the conversation has no lesson', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const published = await lesson(admin)
    const draft = await lesson(admin, { publish: false })
    expect(await call('get_lesson', member, {}, at(published.lessonId))).toMatchObject({
      ok: true,
      value: { title: 'Lesson', goal: 'Goal', content_language: 'en' },
    })
    expect(await call('get_lesson', member, {}, at(draft.lessonId))).toMatchObject({ ok: false, code: 'not_found' })
    expect(await call('get_lesson', admin, {}, at(draft.lessonId), true)).toMatchObject({ ok: true })
    expect(await call('get_lesson', member, {}, at(null))).toMatchObject({ ok: false, code: 'no_lesson' })
  })

  it('lists every part of the lesson in order, with its title and description, and says which have text to read', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const parts = async (lessonId: string) => {
      const outcome = await call('get_lesson', member, {}, at(lessonId))
      return outcome.ok ? (outcome.value as { parts: unknown }).parts : outcome
    }
    const both = await lesson(admin, { publish: false })
    const slide = { id: crypto.randomUUID(), layout: 'title', title: 'Welcome' }
    for (const [position, slides] of [
      [8, [slide]],
      [9, [{ layout: 'gallery' }]],
    ])
      await insert('lesson_activities', { lesson_id: both.lessonId, kind: 'slides', position, content: { slides } })
    await update('lesson_activities', { id: both.videoId }, { title: 'Watch', description: 'What waiting does.' })
    await update('lesson_activities', { id: both.quizId }, { title: 'Try it' })
    await publish(both.lessonId, admin.id)
    expect(await parts(both.lessonId)).toEqual([
      { n: 1, kind: 'video', title: 'Watch', description: 'What waiting does.', has_text: true },
      { n: 2, kind: 'quiz', title: 'Try it' },
      { n: 8, kind: 'slides', has_text: true },
      { n: 9, kind: 'slides', has_text: false },
    ])
    for (const transcript of [null, []]) {
      const silent = await lesson(admin, { transcript })
      expect(await parts(silent.lessonId)).toEqual([
        { n: 1, kind: 'video', has_text: false },
        { n: 2, kind: 'quiz' },
      ])
    }
  })

  it('reads a named part whole from any step, and only a part of that kind in this lesson', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const tree = await lesson(admin, { publish: false })
    const slide = { id: crypto.randomUUID(), layout: 'title', title: 'Welcome' }
    await insert('lesson_activities', {
      lesson_id: tree.lessonId,
      kind: 'slides',
      position: 3,
      content: { slides: [slide] },
    })
    await insert('lesson_activities', {
      lesson_id: tree.lessonId,
      kind: 'video',
      position: 4,
      content: { source: 'link', url: 'https://example.com/v.mp4', provider: 'mp4' },
      transcript: [{ start: 0, text: 'last' }],
    })
    await publish(tree.lessonId, admin.id)
    for (const context of [{ step: 'summary' }, { step: 'video', activity_id: tree.videoId, position: 2 }]) {
      const read = (key: string, input: unknown) => call(key, member, input, at(tree.lessonId, context))
      expect(starts(await read('read_transcript', { position: 0, part: 1 }))).toEqual([0, 30, 90, 200, 300])
      expect(starts(await read('read_transcript', { position: 90, part: 1 }))).toEqual([90, 200, 300])
      expect(await read('read_transcript', { position: 0, part: 4 })).toMatchObject({
        value: { passages: [{ text: 'last' }] },
      })
      expect(await read('read_slides', { part: 3 })).toEqual({
        ok: true,
        value: { slides: [{ n: 1, text: 'Welcome' }] },
      })
      for (const part of [2, 3, 9])
        expect(await read('read_transcript', { position: 0, part })).toMatchObject({ ok: false, code: 'no_video' })
      for (const part of [1, 9])
        expect(await read('read_slides', { part })).toMatchObject({ ok: false, code: 'not_found' })
    }
    const draft = await lesson(admin, { publish: false })
    expect(await call('read_transcript', member, { position: 0, part: 1 }, at(draft.lessonId))).toMatchObject({
      ok: false,
    })
  })

  it('takes no lesson id from the model', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const mine = await lesson(admin)
    const other = await draftLesson({ title: 'Other' })
    await publish(other, admin.id)
    expect(await call('get_lesson', member, { lesson_id: other }, at(mine.lessonId))).toMatchObject({
      ok: false,
      code: 'invalid_arguments',
    })
  })
})

describe('the references of a lesson (ADR-0051)', () => {
  // Written one by one, so their order is the order they were made in.
  async function withReferences(admin: Caller, references: { title: string; text: string }[], publishIt = true) {
    const tree = await lesson(admin, { publish: false })
    for (const content of references)
      await insert('lesson_sources', { lesson_id: tree.lessonId, kind: 'reference', content })
    if (publishIt) await publish(tree.lessonId, admin.id)
    return tree
  }
  type Read = { title: string; text: string; next_page?: number }

  it('lists the references and never a note, also to the author and an admin', async () => {
    const admin = await newCaller({ is_admin: true })
    const other = await newCaller({ is_admin: true })
    const member = await newCaller()
    const tree = await withReferences(admin, [
      { title: 'First', text: 'one' },
      { title: 'Second', text: 'two' },
    ])
    for (const [who, isAdmin] of [
      [member, false],
      [admin, true],
      [other, true],
    ] as const) {
      const listed = await call('get_lesson', who, {}, at(tree.lessonId), isAdmin)
      expect(listed).toMatchObject({
        value: {
          references: [
            { n: 1, title: 'First' },
            { n: 2, title: 'Second' },
          ],
        },
      })
      expect(JSON.stringify(listed)).not.toContain('Note')
      expect(await call('read_reference', who, { n: 2 }, at(tree.lessonId), isAdmin)).toEqual({
        ok: true,
        value: { title: 'Second', text: 'two' },
      })
      // The note of the lesson is no third reference.
      expect(await call('read_reference', who, { n: 3 }, at(tree.lessonId), isAdmin)).toMatchObject({
        ok: false,
        code: 'not_found',
        message: expect.stringContaining('get_lesson'),
      })
    }
    const bare = await lesson(admin)
    const outcome = await call('get_lesson', member, {}, at(bare.lessonId))
    expect(outcome.ok && Object.keys(outcome.value as object)).not.toContain('references')
  })

  it.each([
    ['Vietnamese paragraphs', 'Câu hỏi mở mời người kia kể "chuyện" của mình.\n\n'],
    ['quotes and line breaks', '"\n'],
    ['no space at all', 'ệ'],
    ['two code units each, with no space', 'a😀'],
  ])('pages a full text of %s to the end without loss', async (_name, unit) => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    // The database counts characters, not code units.
    const text = Array.from(unit.repeat(30_000)).slice(0, 30_000).join('')
    const tree = await withReferences(admin, [{ title: 'Long', text }])
    const pages: string[] = []
    let page: number | undefined = 1
    while (page) {
      const outcome = await call('read_reference', member, { n: 1, page }, at(tree.lessonId))
      if (!outcome.ok) throw new Error(outcome.code)
      const read = outcome.value as Read
      pages.push(read.text)
      expect(read.text.isWellFormed()).toBe(true)
      page = read.next_page
    }
    expect(pages.join('')).toBe(text)
    expect(pages.length).toBeGreaterThan(1)
    // A text of nothing but escapes is no real text: every other one fits the calls of one run.
    if (!unit.startsWith('"')) expect(pages.length).toBeLessThanOrEqual(tools.read_reference!.maxCalls!)
    expect(await call('read_reference', member, { n: 1, page: pages.length + 1 }, at(tree.lessonId))).toMatchObject({
      ok: false,
      code: 'not_found',
    })
  })

  it("finds no reference of another lesson, of another member's draft, or outside a lesson", async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const mine = await lesson(admin)
    await withReferences(admin, [{ title: 'Elsewhere', text: 'other' }])
    const draft = await withReferences(admin, [{ title: 'Unfinished', text: 'draft' }], false)
    for (const lessonId of [mine.lessonId, draft.lessonId])
      expect(await call('read_reference', member, { n: 1 }, at(lessonId))).toMatchObject({
        ok: false,
        code: 'not_found',
      })
    expect(await call('read_reference', member, { n: 1 }, at(null))).toMatchObject({ ok: false, code: 'no_lesson' })
    expect(await call('read_reference', member, { n: 1, lesson_id: mine.lessonId }, at(null))).toMatchObject({
      ok: false,
      code: 'invalid_arguments',
    })
  })
})

describe('read_slides (E11-REQ-6)', () => {
  const id = () => crypto.randomUUID()
  const content = {
    slides: [
      { id: id(), layout: 'title', title: 'Welcome', subtitle: 'Start here' },
      { id: id(), layout: 'points', title: 'Why', points: ['One', 'Two'] },
    ],
  }
  async function deck(admin: Caller, o: { publish?: boolean } = {}) {
    const lessonId = await draftLesson()
    const slidesId = (await insert('lesson_activities', { lesson_id: lessonId, kind: 'slides', position: 1, content }))
      .id as string
    await insert('lesson_activities', { lesson_id: lessonId, kind: 'quiz', position: 2 })
    if (o.publish !== false) await publish(lessonId, admin.id)
    return { lessonId, slidesId }
  }

  it('returns the slides of the conversation lesson as text, with the learner place', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const tree = await deck(admin)
    const outcome = await call(
      'read_slides',
      member,
      {},
      at(tree.lessonId, { step: 'slides', activity_id: tree.slidesId, position: 2 }),
    )
    expect(outcome).toEqual({
      ok: true,
      value: {
        current: 2,
        slides: [
          { n: 1, text: 'Welcome\nStart here' },
          { n: 2, text: 'Why\nOne\nTwo' },
        ],
      },
    })
  })

  it('reads every Slides step of the lesson when the context names none', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const tree = await deck(admin)
    expect(await call('read_slides', member, {}, at(tree.lessonId))).toMatchObject({
      ok: true,
      value: { slides: [{ n: 1 }, { n: 2 }] },
    })
  })

  it('finds nothing in a lesson the learner may not open, in a lesson with no slides, or outside a lesson', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const draft = await deck(admin, { publish: false })
    expect(await call('read_slides', member, {}, at(draft.lessonId, { activity_id: draft.slidesId }))).toMatchObject({
      ok: false,
      code: 'not_found',
    })
    const noSlides = await lesson(admin)
    expect(await call('read_slides', member, {}, at(noSlides.lessonId))).toMatchObject({ ok: false, code: 'not_found' })
    expect(await call('read_slides', member, {}, at(null))).toMatchObject({ ok: false, code: 'no_lesson' })
  })

  it('finds no slides in content that fails the schema', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const lessonId = await draftLesson()
    await insert('lesson_activities', {
      lesson_id: lessonId,
      kind: 'slides',
      position: 1,
      content: { slides: [{ layout: 'gallery' }] },
    })
    await insert('lesson_activities', { lesson_id: lessonId, kind: 'quiz', position: 2 })
    await publish(lessonId, admin.id)
    expect(await call('read_slides', member, {}, at(lessonId))).toMatchObject({ ok: false, code: 'not_found' })
  })

  it('takes neither a lesson nor a slide from the model', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const tree = await deck(admin)
    expect(await call('read_slides', member, { lesson_id: tree.lessonId }, at(null))).toMatchObject({
      ok: false,
      code: 'invalid_arguments',
    })
  })
})

describe('read_transcript', () => {
  const video = (tree: { videoId: string; lessonId: string }, extra: Record<string, unknown> = {}) =>
    at(tree.lessonId, { step: 'video', activity_id: tree.videoId, ...extra })

  it('returns the passages within a minute of the position, with their start times', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const tree = await lesson(admin)
    expect(await call('read_transcript', member, { position: 0 }, video(tree))).toMatchObject({
      ok: true,
      value: {
        passages: [
          { start: 0, text: 'first' },
          { start: 30, text: 'second' },
        ],
      },
    })
    expect(starts(await call('read_transcript', member, { position: 60 }, video(tree)))).toEqual([0, 30, 90])
    expect(starts(await call('read_transcript', member, { position: 200 }, video(tree)))).toEqual([200])
  })

  it('returns the last passages past the end of the video', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const tree = await lesson(admin)
    expect(starts(await call('read_transcript', member, { position: 9000 }, video(tree)))).toEqual([90, 200, 300])
  })

  it('reports a Video with no transcript as a result, not as an error', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    for (const transcript of [null, []]) {
      const tree = await lesson(admin, { transcript })
      expect(await call('read_transcript', member, { position: 5 }, video(tree))).toEqual({
        ok: true,
        value: { no_transcript: true },
      })
    }
  })

  it('reads the Video named by the learner step, only of this lesson, and only where the learner may read it', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const tree = await lesson(admin)
    const elsewhere = await lesson(admin)
    const draft = await lesson(admin, { publish: false })
    expect(await call('read_transcript', member, { position: 0 }, video(tree))).toMatchObject({ ok: true })
    // The Video of another lesson, the Quiz of this one, and a step with no Video.
    expect(
      await call('read_transcript', member, { position: 0 }, at(tree.lessonId, { activity_id: elsewhere.videoId })),
    ).toMatchObject({ ok: false, code: 'not_found' })
    expect(
      await call('read_transcript', member, { position: 0 }, at(tree.lessonId, { activity_id: tree.quizId })),
    ).toMatchObject({ ok: false, code: 'not_found' })
    expect(await call('read_transcript', member, { position: 0 }, at(tree.lessonId, { step: 'quiz' }))).toMatchObject({
      ok: false,
      code: 'no_video',
    })
    expect(
      await call('read_transcript', member, { position: 0 }, at(tree.lessonId, { activity_id: 'not-an-id' })),
    ).toMatchObject({ ok: false, code: 'no_video' })
    expect(
      await call('read_transcript', member, { position: 0 }, at(null, { activity_id: tree.videoId })),
    ).toMatchObject({ ok: false, code: 'no_lesson' })
    // A draft is not found for a learner, and found for its author.
    expect(await call('read_transcript', member, { position: 0 }, video(draft))).toMatchObject({
      ok: false,
      code: 'not_found',
    })
    expect(await call('read_transcript', admin, { position: 0 }, video(draft), true)).toMatchObject({ ok: true })
  })

  it('reads the last Video of the lesson at the summary, and finds none in a lesson with no Video', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const summary = (lessonId: string) => at(lessonId, { step: 'summary' })
    const tree = await lesson(admin)
    expect(starts(await call('read_transcript', member, { position: 0 }, summary(tree.lessonId)))).toEqual([
      0, 30, 90, 200, 300,
    ])
    const two = await lesson(admin, { publish: false })
    await insert('lesson_activities', {
      lesson_id: two.lessonId,
      kind: 'video',
      position: 9,
      content: { source: 'link', url: 'https://example.com/v.mp4', provider: 'mp4' },
      transcript: [{ start: 0, text: 'last' }],
    })
    expect(await call('read_transcript', member, { position: 0 }, summary(two.lessonId))).toMatchObject({ ok: false })
    await publish(two.lessonId, admin.id)
    expect(await call('read_transcript', member, { position: 0 }, summary(two.lessonId))).toEqual({
      ok: true,
      value: { passages: [{ start: 0, text: 'last' }] },
    })
    const empty = await draftLesson()
    expect(await call('read_transcript', admin, { position: 0 }, summary(empty), true)).toMatchObject({
      ok: false,
      code: 'no_video',
    })
  })

  it('reads the whole Video in one call at the summary, and pages a long one with the position to go on from', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const passages = (n: number, size: number) =>
      Array.from({ length: n }, (_, i) => ({ start: i * 8, text: `${i} ${'x'.repeat(size)}` }))
    const read = (lessonId: string, position: number) =>
      call('read_transcript', member, { position }, at(lessonId, { step: 'summary' }))

    const short = await lesson(admin, { transcript: passages(40, 50) })
    expect(await read(short.lessonId, 0)).toEqual({ ok: true, value: { passages: passages(40, 50) } })

    const long = await lesson(admin, { transcript: passages(100, 300) })
    const seen: number[] = []
    let next: number | undefined = 0
    let calls = 0
    while (next !== undefined && calls < 4) {
      const outcome = await read(long.lessonId, next)
      if (!outcome.ok) throw new Error(outcome.code)
      const value = outcome.value as { passages: { start: number }[]; next_position?: number }
      seen.push(...value.passages.map((p) => p.start))
      next = value.next_position
      calls++
    }
    expect(calls).toBeGreaterThan(1)
    expect(seen).toEqual(passages(100, 300).map((p) => p.start))
  })

  describe('on a quiz step', () => {
    const quiz = (tree: { lessonId: string; questionId: string }) =>
      at(tree.lessonId, { step: 'quiz', question_id: tree.questionId })

    it('reads the Video before the Quiz: the first passages for the position 0 a quiz has, and the window for a real one', async () => {
      const admin = await newCaller({ is_admin: true })
      const member = await newCaller()
      const tree = await lesson(admin)
      expect(starts(await call('read_transcript', member, { position: 0 }, quiz(tree)))).toEqual([0, 30, 90, 200, 300])
      expect(starts(await call('read_transcript', member, { position: 200 }, quiz(tree)))).toEqual([200])
    })

    it('limits the first passages to five', async () => {
      const admin = await newCaller({ is_admin: true })
      const member = await newCaller()
      const tree = await lesson(admin, {
        transcript: Array.from({ length: 8 }, (_, i) => ({ start: i * 10, text: `p${i}` })),
      })
      expect(starts(await call('read_transcript', member, { position: 0 }, quiz(tree)))).toEqual([0, 10, 20, 30, 40])
    })

    it('uses the nearest Video before the Quiz, and reports a Video with no transcript as a result', async () => {
      const admin = await newCaller({ is_admin: true })
      const member = await newCaller()
      const tree = await lesson(admin, { publish: false })
      // The first Video stays, a nearer one comes before the Quiz, and one after the Quiz does not count.
      const video = (position: number, text: string) =>
        insert('lesson_activities', {
          lesson_id: tree.lessonId,
          kind: 'video',
          position,
          content: { source: 'link', url: 'https://example.com/v.mp4', provider: 'mp4' },
          transcript: [{ start: 0, text }],
        })
      await update('lesson_activities', { id: tree.quizId }, { position: 5 })
      await video(2, 'nearest')
      await video(7, 'after')
      await publish(tree.lessonId, admin.id)
      expect(await call('read_transcript', member, { position: 0 }, quiz(tree))).toEqual({
        ok: true,
        value: { passages: [{ start: 0, text: 'nearest' }] },
      })
      const bare = await lesson(admin, { transcript: null })
      expect(await call('read_transcript', member, { position: 0 }, quiz(bare))).toEqual({
        ok: true,
        value: { no_transcript: true },
      })
    })

    it('finds no video when no Video comes before the Quiz', async () => {
      const admin = await newCaller({ is_admin: true })
      const member = await newCaller()
      const tree = await lesson(admin, { publish: false })
      await update('lesson_activities', { id: tree.videoId }, { position: 10 })
      await publish(tree.lessonId, admin.id)
      expect(await call('read_transcript', member, { position: 0 }, quiz(tree))).toMatchObject({
        ok: false,
        code: 'no_video',
      })
    })

    it('does not find a question of another lesson, nor one a learner may not read', async () => {
      const admin = await newCaller({ is_admin: true })
      const member = await newCaller()
      const tree = await lesson(admin)
      const elsewhere = await lesson(admin)
      const draft = await lesson(admin, { publish: false })
      expect(
        await call(
          'read_transcript',
          member,
          { position: 0 },
          at(tree.lessonId, { step: 'quiz', question_id: elsewhere.questionId }),
        ),
      ).toMatchObject({ ok: false, code: 'not_found' })
      expect(await call('read_transcript', member, { position: 0 }, quiz(draft))).toMatchObject({
        ok: false,
        code: 'not_found',
      })
      expect(await call('read_transcript', admin, { position: 0 }, quiz(draft), true)).toMatchObject({ ok: true })
    })
  })

  it('refuses a position that is not a number of seconds', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const tree = await lesson(admin)
    for (const position of [-1, 'six', null])
      expect(await call('read_transcript', member, { position }, video(tree))).toMatchObject({
        ok: false,
        code: 'invalid_arguments',
      })
  })
})

describe('get_question', () => {
  const attempt = (
    member: Caller,
    tree: { lessonId: string; questionId: string },
    choiceId: string,
    correct: boolean,
    created?: string,
  ) =>
    insert('question_attempts', {
      id: crypto.randomUUID(),
      member_id: member.id,
      question_id: tree.questionId,
      lesson_id: tree.lessonId,
      response: { choice_id: choiceId },
      is_correct: correct,
      ...(created ? { created_at: created } : {}),
    })
  const choices = async (questionId: string) =>
    (
      (await sql`select content from public.quiz_questions where id = ${questionId}`)[0]!.content as {
        choices: { id: string; text: string }[]
      }
    ).choices

  it('returns the question and its choices before the learner checks, never the key or an explanation', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const tree = await lesson(admin)
    const [right] = await choices(tree.questionId)
    const outcome = await call('get_question', member, { question_id: tree.questionId }, at(tree.lessonId))
    expect(outcome).toEqual({ ok: true, value: { question: 'Pick one', choices: ['A', 'B'] } })
    const text = JSON.stringify(outcome)
    for (const secret of [right!.id, 'correct', 'explanation', 'Yes', 'No']) expect(text).not.toContain(secret)
  })

  it('adds the choice the learner checked and its result, the latest one, and still not the key', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const other = await newCaller()
    const tree = await lesson(admin)
    const [right, wrong] = await choices(tree.questionId)
    await attempt(member, tree, wrong!.id, false, '2026-01-01T00:00:00Z')
    expect(await call('get_question', member, { question_id: tree.questionId }, at(tree.lessonId))).toEqual({
      ok: true,
      value: { question: 'Pick one', choices: ['A', 'B'], checked: { choice: 'B', correct: false } },
    })
    await attempt(member, tree, right!.id, true, '2026-01-02T00:00:00Z')
    const after = await call('get_question', member, { question_id: tree.questionId }, at(tree.lessonId))
    expect(after).toEqual({
      ok: true,
      value: { question: 'Pick one', choices: ['A', 'B'], checked: { choice: 'A', correct: true } },
    })
    expect(JSON.stringify(after)).not.toContain('explanation')
    // Another learner's answer is not this learner's.
    expect(await call('get_question', other, { question_id: tree.questionId }, at(tree.lessonId))).toEqual({
      ok: true,
      value: { question: 'Pick one', choices: ['A', 'B'] },
    })
  })

  it('finds a question of the conversation lesson, not one of another lesson, and not one of a draft for a learner', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const tree = await lesson(admin)
    const elsewhere = await lesson(admin)
    const draft = await lesson(admin, { publish: false })
    expect(await call('get_question', member, { question_id: tree.questionId }, at(tree.lessonId))).toMatchObject({
      ok: true,
    })
    expect(await call('get_question', member, { question_id: elsewhere.questionId }, at(tree.lessonId))).toMatchObject({
      ok: false,
      code: 'not_found',
    })
    expect(await call('get_question', member, { question_id: draft.questionId }, at(draft.lessonId))).toMatchObject({
      ok: false,
      code: 'not_found',
    })
    expect(
      await call('get_question', admin, { question_id: draft.questionId }, at(draft.lessonId), true),
    ).toMatchObject({ ok: true })
    expect(await call('get_question', member, { question_id: tree.questionId }, at(null))).toMatchObject({
      ok: false,
      code: 'no_lesson',
    })
  })
})
