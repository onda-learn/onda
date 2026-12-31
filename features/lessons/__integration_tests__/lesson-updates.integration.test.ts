import { readLessonExtras } from '@/features/lessons/services/lesson-extras'
import { beforeAll, describe, expect, it } from 'vitest'
import { readAll } from '@/server/supabase/read-all'
import { fakeEmbedding } from '@/tests/support/fake-model'
import {
  draftLesson,
  errorCode,
  insert,
  makeReviewItemsDue,
  newCaller,
  newCaptions,
  newFlashcard,
  newReference,
  publish,
  service,
  share,
  stored,
  update,
  videoContent,
  type Caller,
  type Row,
} from '@/tests/support/onda-db'

// The SQL of an in-place lesson update (ADR-0050), called as the clients call it.
let admin: Caller
let author: Caller
let other: Caller
beforeAll(async () => {
  ;[admin, author, other] = await Promise.all([newCaller({ is_admin: true }), newCaller(), newCaller()])
})

// --- helpers ---

async function call(who: Caller, fn: string, args: Row = {}) {
  const { data, error } = await who.client.rpc(fn, args)
  return error ? `error ${error.code}` : (data ?? '')
}
async function ok(q: PromiseLike<{ data: unknown; error: { message: string } | null }>) {
  const { data, error } = await q
  if (error) throw new Error(error.message)
  return data
}
const rows = async (table: string, key: Row, order = 'id') =>
  (await ok(service.from(table).select().match(key).order(order))) as Row[]
const live = (table: string, lessonId: string) =>
  ok(service.from(table).select().eq('lesson_id', lessonId).is('retired_at', null).order('position')) as Promise<Row[]>
const version = async (id: string) => (await stored('lessons', { id }))!.version as number
const start = async (lessonId: string, by = author) => {
  const id = await call(by, 'start_lesson_update', { p_lesson: lessonId })
  expect(id).not.toEqual(expect.stringMatching(/^error/))
  return id as string
}
const send = async (updateId: string, by = author) =>
  call(by, 'share_lesson', { p_lesson: updateId, p_version: await version(updateId) })

const question = (prompt: string) => {
  const choices = [
    { id: crypto.randomUUID(), text: 'A' },
    { id: crypto.randomUUID(), text: 'B' },
  ]
  const key = { correct_choice_id: choices[0]!.id, explanations: { [choices[0]!.id]: 'Yes', [choices[1]!.id]: 'No' } }
  return { content: { prompt, choices }, key }
}
const slide = (body: string) => ({ slides: [{ id: crypto.randomUUID(), layout: 'text', title: 'T', body }] })

// One Video, one Slides, one Quiz of three questions, two flashcards, one note and one reference; a caption track when asked.
async function fullLesson(status: 'shared' | 'published' = 'published', by = author, captions = false) {
  const id = await draftLesson({ created_by: by.id })
  const activity = async (kind: string, position: number, content: Row, extra: Row = {}) =>
    (await insert('lesson_activities', { lesson_id: id, kind, position, content, ...extra })).id as string
  const videoId = await activity('video', 1, videoContent, { transcript: [{ start: 0, text: 'Words.' }] })
  const slidesId = await activity('slides', 2, slide('One'))
  const quizId = await activity('quiz', 3, {})
  const questions: string[] = []
  for (const position of [1, 2, 3]) {
    const q = question(`Q${position}`)
    const row = await insert('quiz_questions', {
      activity_id: quizId,
      lesson_id: id,
      kind: 'single_choice',
      position,
      content: q.content,
    })
    await insert('quiz_question_keys', { question_id: row.id, lesson_id: id, key: q.key })
    questions.push(row.id as string)
  }
  const flashcards = [await newFlashcard(id, 1), await newFlashcard(id, 2)]
  await insert('lesson_sources', { lesson_id: id, kind: 'note', content: { text: 'Note' } })
  await newReference(id)
  if (captions) await newCaptions({ lessonId: id, videoId }, 'vi')
  await share(id)
  if (status === 'published') await publish(id, admin.id)
  return { id, videoId, slidesId, quizId, activities: [videoId, slidesId, quizId], questions, flashcards }
}
type Full = Awaited<ReturnType<typeof fullLesson>>

// The parts of an update, as its draft tools would change them.
async function partsOf(updateId: string) {
  const [activities, questions, flashcards] = await Promise.all([
    live('lesson_activities', updateId),
    live('quiz_questions', updateId),
    live('lesson_flashcards', updateId),
  ])
  const byKind = (kind: string) => activities.find((a) => a.kind === kind)!
  return { video: byKind('video'), slides: byKind('slides'), quiz: byKind('quiz'), questions, flashcards }
}
const liveIds = async (lessonId: string) => ({
  activities: (await live('lesson_activities', lessonId)).map((r) => r.id),
  questions: (await live('quiz_questions', lessonId)).map((r) => r.id),
  flashcards: (await live('lesson_flashcards', lessonId)).map((r) => r.id),
})
const keyOf = async (questionId: unknown) =>
  (await stored('quiz_question_keys', { question_id: questionId }))!.key as {
    correct_choice_id: string
    explanations: Record<string, string>
  }
// A published lesson: the author sends the update and an admin approves it.
const applied = async (
  t: Full,
  change: (parts: Awaited<ReturnType<typeof partsOf>>, id: string) => Promise<unknown>,
) => {
  const updateId = await start(t.id)
  await change(await partsOf(updateId), updateId)
  expect(await send(updateId)).toBe('submitted')
  expect(await call(admin, 'approve_lesson', { p_lesson: updateId, p_version: await version(updateId) })).not.toMatch(
    /^error/,
  )
  return updateId
}

const complete = async (who: Caller, lessonId: string, activityId: string) =>
  ok(
    service.rpc('complete_activity', {
      p_member: who.id,
      p_activity: activityId,
      p_lesson: lessonId,
      p_due_at: new Date().toISOString(),
    }),
  )
const attempt = (who: Caller, lessonId: string, questionId: string) =>
  insert('question_attempts', {
    id: crypto.randomUUID(),
    member_id: who.id,
    question_id: questionId,
    lesson_id: lessonId,
    response: { choice_id: 'x' },
    is_correct: true,
  })
async function finish(who: Caller, t: Full) {
  for (const q of t.questions) await attempt(who, t.id, q)
  for (const a of t.activities) await complete(who, t.id, a)
}
const day = () => ({
  p_now: new Date().toISOString(),
  p_day_start: new Date(Date.now() - 3_600_000).toISOString(),
  p_day_end: new Date(Date.now() + 3_600_000).toISOString(),
})

// --- cases ---

describe('start_lesson_update', () => {
  it('gives the author one update with every part copied, the same on a second call', async () => {
    const t = await fullLesson('published', author, true)
    const updateId = await start(t.id)
    expect(await start(t.id)).toBe(updateId)
    expect(await stored('lessons', { id: updateId })).toMatchObject({
      status: 'draft',
      updates_lesson_id: t.id,
      title: 'Lesson',
      goal: 'Goal',
      content_language: 'en',
      created_by: author.id,
    })
    const parts = await partsOf(updateId)
    expect(parts.questions).toHaveLength(3)
    expect(parts.flashcards).toHaveLength(2)
    expect((await keyOf(parts.questions[0]!.id)).correct_choice_id).toBeDefined()
    expect(await rows('lesson_captions', { lesson_id: updateId })).toMatchObject([{ language: 'vi' }])
    expect(await rows('lesson_sources', { lesson_id: updateId }, 'kind')).toMatchObject([
      { kind: 'note', content: { text: 'Note' } },
      { kind: 'reference', content: { title: 'T', text: 'Body' } },
    ])
  })

  it('refuses another member, an admin who is not the author and a draft', async () => {
    const t = await fullLesson()
    const draft = await draftLesson({ created_by: author.id })
    for (const [who, id] of [
      [other, t.id],
      [admin, t.id],
      [author, draft],
    ] as const)
      expect(await call(who, 'start_lesson_update', { p_lesson: id })).toBe('error ON020')
  })

  it('gives one update to two calls at once', async () => {
    const t = await fullLesson()
    const [a, b] = await Promise.all([start(t.id), start(t.id)])
    expect(a).toBe(b)
    expect(await rows('lessons', { updates_lesson_id: t.id })).toHaveLength(1)
  })

  it('lets no member write updates_lesson_id, edition or submitted_at', async () => {
    const t = await fullLesson()
    const draft = await draftLesson({ created_by: author.id })
    for (const patch of [{ updates_lesson_id: t.id }, { edition: 9 }, { submitted_at: new Date().toISOString() }]) {
      expect(await errorCode(author.client.from('lessons').update(patch).eq('id', draft))).toBe('42501')
      expect(await errorCode(author.client.from('lessons').insert({ content_language: 'en', ...patch }))).toBe('42501')
    }
  })
})

describe('who reads an update', () => {
  const tables = [
    'lesson_activities',
    'quiz_questions',
    'quiz_question_keys',
    'lesson_flashcards',
    'lesson_captions',
    'lesson_sources',
  ]
  const seen = async (who: Caller, updateId: string) => [
    ((await ok(who.client.from('lessons').select('id').eq('id', updateId))) as Row[]).length > 0,
    ...(await Promise.all(
      tables.map(
        async (table) =>
          ((await ok(who.client.from(table).select('lesson_id').eq('lesson_id', updateId))) as Row[]).length > 0,
      ),
    )),
  ]
  const none = Array(tables.length + 1).fill(false)
  const all = Array(tables.length + 1).fill(true)

  it('is its author alone until it is submitted, then also an admin, never another member', async () => {
    const t = await fullLesson('published', author, true)
    const updateId = await start(t.id)
    expect(await seen(author, updateId)).toEqual(all)
    expect(await seen(admin, updateId)).toEqual(none)
    expect(await seen(other, updateId)).toEqual(none)
    expect(await send(updateId)).toBe('submitted')
    expect(await seen(admin, updateId)).toEqual(all)
    expect(await seen(other, updateId)).toEqual(none)

    expect(await call(other, 'accept_lesson_share', { p_lesson: updateId })).toBe('error ON040')
    const course = (await insert('courses', { title: 'Course', created_by: admin.id })).id as string
    const lecture = (await insert('lectures', { course_id: course, title: 'Part', position: 1 })).id as string
    await admin.client
      .from('lecture_lessons')
      .insert({ course_id: course, lecture_id: lecture, lesson_id: updateId, position: 1 })
    expect(await rows('lecture_lessons', { lesson_id: updateId })).toEqual([])
  })
})

describe('share_lesson of an update', () => {
  it('applies to a shared lesson, waits for a published one, and applies for an admin author', async () => {
    const shared = await fullLesson('shared')
    const published = await fullLesson()
    const theirs = await fullLesson('published', admin)
    expect(await send(await start(shared.id))).toBe('updated')

    const waiting = await start(published.id)
    await update('lessons', { id: waiting }, { title: 'New' })
    const before = await stored('lessons', { id: published.id })
    expect(await send(waiting)).toBe('submitted')
    expect(await stored('lessons', { id: published.id })).toEqual(before)
    expect(await stored('lessons', { id: waiting })).toMatchObject({ status: 'draft', is_deleted: false })
    expect((await stored('lessons', { id: waiting }))!.submitted_at).not.toBeNull()

    expect(await send(await start(theirs.id, admin), admin)).toBe('updated')
  })

  it('refuses an update with no quiz, and one of a deleted lesson', async () => {
    const t = await fullLesson()
    const updateId = await start(t.id)
    await ok(service.from('quiz_questions').delete().eq('lesson_id', updateId))
    await ok(service.from('lesson_activities').delete().eq('lesson_id', updateId).eq('kind', 'quiz'))
    expect(await send(updateId)).toBe('error ON024')

    const gone = await fullLesson()
    const orphan = await start(gone.id)
    await update('lessons', { id: gone.id }, { is_deleted: true })
    expect(await stored('lessons', { id: orphan })).toMatchObject({ is_deleted: true })
    expect(await send(orphan)).toBe('error ON020')
    expect(await call(author, 'start_lesson_update', { p_lesson: gone.id })).toBe('error ON020')
  })
})

describe('applying an update', () => {
  it('keeps every part when nothing changed, and raises only edition and version', async () => {
    const t = await fullLesson('shared')
    await insert('lesson_readers', { lesson_id: t.id, member_id: other.id })
    await insert('lesson_passages', {
      lesson_id: t.id,
      activity_id: t.videoId,
      kind: 'transcript',
      position: 1,
      start_seconds: 0,
      text: 'Words.',
      embedding: JSON.stringify(fakeEmbedding('Words.')),
      embedding_model: 'fake',
    })
    const course = (await insert('courses', { title: 'Course', created_by: admin.id })).id as string
    const lecture = (await insert('lectures', { course_id: course, title: 'Part', position: 1 })).id as string
    await insert('lecture_lessons', { course_id: course, lecture_id: lecture, lesson_id: t.id, position: 1 })
    const before = (await stored('lessons', { id: t.id }))!
    const ids = await liveIds(t.id)

    const updateId = await start(t.id)
    expect(await send(updateId)).toBe('updated')

    expect(await liveIds(t.id)).toEqual(ids)
    expect(await stored('lessons', { id: t.id })).toMatchObject({
      status: 'shared',
      edition: (before.edition as number) + 1,
      version: (before.version as number) + 1,
      title: before.title,
    })
    expect(await rows('lesson_passages', { lesson_id: t.id })).toEqual([])
    expect(await rows('lecture_lessons', { lesson_id: t.id })).toHaveLength(1)
    expect(await rows('lesson_readers', { lesson_id: t.id })).toHaveLength(1)
    expect(await stored('lessons', { id: updateId })).toMatchObject({ is_deleted: true, submitted_at: null })
  })

  it('keeps an activity whose title, description or transcript changed', async () => {
    const t = await fullLesson()
    await applied(t, async ({ video }) =>
      update(
        'lesson_activities',
        { id: video.id },
        { title: 'Watch', description: 'Why', transcript: [{ start: 0, text: 'Other.' }] },
      ),
    )
    expect((await liveIds(t.id)).activities).toEqual(t.activities)
    expect(await stored('lesson_activities', { id: t.videoId })).toMatchObject({
      title: 'Watch',
      description: 'Why',
      transcript: [{ start: 0, text: 'Other.' }],
    })
  })

  it('retires a changed deck for a new one', async () => {
    const t = await fullLesson()
    await applied(t, async ({ slides }) => update('lesson_activities', { id: slides.id }, { content: slide('Two') }))
    const [video, slides, quiz] = (await liveIds(t.id)).activities
    expect([video, quiz]).toEqual([t.videoId, t.quizId])
    expect(slides).not.toBe(t.slidesId)
    expect((await stored('lesson_activities', { id: t.slidesId }))!.retired_at).not.toBeNull()
  })

  it.each(['prompt', 'choice text', 'correct choice', 'explanation'])(
    'makes a new question when its %s changed',
    async (what) => {
      const t = await fullLesson()
      await applied(t, async ({ questions }) => {
        const q = questions[0]!
        const content = q.content as { prompt: string; choices: { id: string; text: string }[] }
        const key = await keyOf(q.id)
        const [first, second] = content.choices
        if (what === 'prompt') content.prompt = 'New?'
        if (what === 'choice text') second!.text = 'C'
        if (what === 'correct choice') key.correct_choice_id = second!.id
        if (what === 'explanation') key.explanations[first!.id] = 'Because'
        await update('quiz_questions', { id: q.id }, { content })
        await update('quiz_question_keys', { question_id: q.id }, { key })
      })
      const [first, ...rest] = (await liveIds(t.id)).questions
      expect(first).not.toBe(t.questions[0])
      expect(rest).toEqual(t.questions.slice(1))
      expect((await stored('quiz_questions', { id: t.questions[0] }))!.retired_at).not.toBeNull()
    },
  )

  it('keeps ids through a reorder, and takes how many questions the same quiz asks', async () => {
    const t = await fullLesson()
    await applied(t, async ({ video, slides, quiz, questions, flashcards }) => {
      const swap = async (table: string, a: Row, b: Row) => {
        await update(table, { id: a.id }, { position: 99 })
        await update(table, { id: b.id }, { position: a.position })
        await update(table, { id: a.id }, { position: b.position })
      }
      await swap('lesson_activities', video, slides)
      await swap('quiz_questions', questions[0]!, questions[1]!)
      await swap('lesson_flashcards', flashcards[0]!, flashcards[1]!)
      await update('lesson_activities', { id: quiz.id }, { content: { questions_shown: 2 } })
    })
    const [q1, q2, q3] = t.questions
    expect(await liveIds(t.id)).toEqual({
      activities: [t.slidesId, t.videoId, t.quizId],
      questions: [q2, q1, q3],
      flashcards: [t.flashcards[1], t.flashcards[0]],
    })
    expect(await stored('lesson_activities', { id: t.quizId })).toMatchObject({ content: { questions_shown: 2 } })
  })

  it('retires what was removed, hides it from every member and keeps it for the service', async () => {
    const t = await fullLesson()
    await applied(t, async ({ slides, questions, flashcards }) => {
      await ok(service.from('lesson_activities').delete().eq('id', slides.id))
      await ok(service.from('quiz_questions').delete().eq('id', questions[2]!.id))
      await ok(service.from('lesson_flashcards').delete().eq('id', flashcards[1]!.id))
    })
    expect(await liveIds(t.id)).toEqual({
      activities: [t.videoId, t.quizId],
      questions: t.questions.slice(0, 2),
      flashcards: [t.flashcards[0]],
    })
    for (const [table, id] of [
      ['lesson_activities', t.slidesId],
      ['quiz_questions', t.questions[2]],
      ['lesson_flashcards', t.flashcards[1]],
    ] as const) {
      expect((await stored(table, { id }))!.retired_at).not.toBeNull()
      for (const who of [author, admin, other])
        expect(await ok(who.client.from(table).select('id').eq('id', id!))).toEqual([])
    }
  })

  it.each(['shared', 'published'] as const)('applies to a %s lesson that has a caption track', async (status) => {
    const t = await fullLesson(status, author, true)
    const updateId = await start(t.id)
    expect(await send(updateId)).toBe(status === 'shared' ? 'updated' : 'submitted')
    if (status === 'published')
      expect(
        await call(admin, 'approve_lesson', { p_lesson: updateId, p_version: await version(updateId) }),
      ).not.toEqual(expect.stringMatching(/^error/))
    expect(await rows('lesson_captions', { lesson_id: t.id })).toMatchObject([
      { activity_id: t.videoId, language: 'vi' },
    ])
    expect((await liveIds(t.id)).activities).toEqual(t.activities)
  })

  it('keeps the quiz that stays when the other of two is removed, or when they change places', async () => {
    const t = await fullLesson('shared')
    const second = await insert('lesson_activities', {
      lesson_id: t.id,
      kind: 'quiz',
      position: 9,
      content: {},
    })
    const other = question('Only in the second quiz')
    const added = await insert('quiz_questions', {
      activity_id: second.id,
      lesson_id: t.id,
      kind: 'single_choice',
      position: 1,
      content: other.content,
    })
    await insert('quiz_question_keys', { question_id: added.id, lesson_id: t.id, key: other.key })
    const before = await liveIds(t.id)

    const swapped = await start(t.id)
    const quizzes = (await live('lesson_activities', swapped)).filter((a) => a.kind === 'quiz')
    await update('lesson_activities', { id: quizzes[0]!.id }, { position: 20 })
    expect(await send(swapped)).toBe('updated')
    expect((await liveIds(t.id)).activities.sort()).toEqual(before.activities.sort())
    expect((await liveIds(t.id)).questions.sort()).toEqual(before.questions.sort())

    const removed = await start(t.id)
    const first = (await live('lesson_activities', removed)).find((a) => a.kind === 'quiz' && a.position === 20)
    await ok(
      service
        .from('lesson_activities')
        .delete()
        .eq('id', first!.id as string),
    )
    expect(await send(removed)).toBe('updated')
    const after = await liveIds(t.id)
    expect(after.activities).toContain(second.id)
    expect(after.questions).toEqual([added.id])
  })

  it('replaces the captions, the notes and the references', async () => {
    const t = await fullLesson('published', author, true)
    await applied(t, async (_, updateId) => {
      await update('lesson_captions', { lesson_id: updateId }, { language: 'ja' })
      await update('lesson_sources', { lesson_id: updateId, kind: 'note' }, { content: { text: 'New note' } })
      const content = { title: 'New', text: 'New body' }
      await update('lesson_sources', { lesson_id: updateId, kind: 'reference' }, { content })
    })
    expect(await rows('lesson_captions', { lesson_id: t.id })).toMatchObject([
      { activity_id: t.videoId, language: 'ja' },
    ])
    expect(await rows('lesson_sources', { lesson_id: t.id }, 'kind')).toMatchObject([
      { content: { text: 'New note' } },
      { content: { title: 'New', text: 'New body' } },
    ])
  })

  it('keeps the references in the order the author saved them, in the update and after it', async () => {
    const t = await fullLesson('published', author, true)
    const titles = async (id: string) =>
      (await readLessonExtras(author.client as never, id)).data!.references.map((r) => r.title)
    const wanted = ['1', '2', '3', '4', '5']
    await applied(t, async (_, updateId) => {
      const references = wanted.map((title) => ({ id: crypto.randomUUID(), title, text: 'Body' }))
      const p_document = { references }
      await call(author, 'save_lesson_document', {
        p_lesson_id: updateId,
        p_version: await version(updateId),
        p_document,
      })
    })
    expect(await titles(t.id)).toEqual(wanted)
    expect(await titles(await start(t.id))).toEqual(wanted)
  })

  it('changes the content language to that of a former caption track', async () => {
    const t = await fullLesson('published', author, true)
    await applied(t, async (_, updateId) => {
      await ok(service.from('lesson_captions').delete().eq('lesson_id', updateId))
      await update('lessons', { id: updateId }, { content_language: 'vi' })
    })
    expect(await stored('lessons', { id: t.id })).toMatchObject({ content_language: 'vi' })
    expect(await rows('lesson_captions', { lesson_id: t.id })).toEqual([])
  })
})

describe('learners across an update', () => {
  const change = async ({ slides, questions, flashcards }: Awaited<ReturnType<typeof partsOf>>) => {
    await update('lesson_activities', { id: slides.id }, { content: slide('Two') })
    await update('quiz_questions', { id: questions[0]!.id }, { content: question('New?').content })
    const content = (await stored('quiz_questions', { id: questions[0]!.id }))!.content as { choices: { id: string }[] }
    await update(
      'quiz_question_keys',
      { question_id: questions[0]!.id },
      { key: { correct_choice_id: content.choices[0]!.id, explanations: {} } },
    )
    await update('lesson_flashcards', { id: flashcards[0]!.id }, { front: 'New front' })
  }

  it('keeps a finished member finished, a partial one unfinished, and every attempt', async () => {
    const [done, slidesOnly, partQuiz] = await Promise.all([newCaller(), newCaller(), newCaller()])
    const t = await fullLesson()
    await finish(done, t)
    await complete(slidesOnly, t.id, t.slidesId)
    await attempt(partQuiz, t.id, t.questions[0]!)
    await attempt(partQuiz, t.id, t.questions[1]!)
    const progress = (who: Caller) => rows('activity_progress', { member_id: who.id, lesson_id: t.id }, 'activity_id')
    const attempts = () => rows('question_attempts', { lesson_id: t.id })
    const oldAttempts = await attempts()
    const oldDone = await progress(done)
    const oldSlidesOnly = await progress(slidesOnly)

    await applied(t, change)

    const ids = await liveIds(t.id)
    const newSlides = ids.activities[1]
    const after = await progress(done)
    expect(after).toHaveLength(oldDone.length + 1)
    const latest = oldDone
      .map((r) => r.created_at as string)
      .sort()
      .at(-1)
    expect(after.find((r) => r.activity_id === newSlides)).toMatchObject({ created_at: latest, edition: 1 })
    expect(await progress(slidesOnly)).toEqual(oldSlidesOnly)
    expect(await attempts()).toEqual(oldAttempts)
    expect(ids.questions[1]).toBe(t.questions[1])
    const items = await rows('review_items', { member_id: done.id, lesson_id: t.id })
    expect(items.map((i) => i.flashcard_id)).toContain(ids.flashcards[0])
    expect(await rows('review_items', { member_id: slidesOnly.id })).toEqual([])

    // A repeat of a kept step raises its edition and adds no row.
    await complete(done, t.id, t.videoId)
    const repeated = await progress(done)
    expect(repeated).toHaveLength(after.length)
    expect(repeated.find((r) => r.activity_id === t.videoId)).toMatchObject({ edition: 2 })
  })

  it('starts the review of a member whose only open step was removed', async () => {
    const learner = await newCaller()
    const t = await fullLesson()
    for (const q of t.questions) await attempt(learner, t.id, q)
    for (const a of t.activities) if (a !== t.slidesId) await complete(learner, t.id, a)
    expect(await rows('review_items', { member_id: learner.id })).toEqual([])

    await applied(t, async ({ slides }) => {
      await ok(
        service
          .from('lesson_activities')
          .delete()
          .eq('id', slides.id as string),
      )
    })
    // Three answered questions and two flashcards, none of them due today.
    const items = await rows('review_items', { member_id: learner.id })
    expect(items).toHaveLength(5)
    for (const i of items) expect(Date.parse(i.due_at as string)).toBeGreaterThan(Date.now() + 23 * 3600_000)
  })

  it('offers no retired item in review, and a retired item does not keep the day open', async () => {
    const learner = await newCaller()
    const t = await fullLesson()
    await finish(learner, t)
    await applied(t, change)
    await makeReviewItemsDue(learner.id)
    // Only the retired items and one flashcard in use stay due.
    await ok(
      service
        .from('review_items')
        .update({ due_at: new Date(Date.now() + 86_400_000).toISOString() })
        .eq('member_id', learner.id)
        .or(`question_id.in.(${t.questions.slice(1).join()}),flashcard_id.in.(${(await liveIds(t.id)).flashcards[0]})`),
    )
    const offered = (await call(learner, 'review_session', day())) as Row[]
    expect(offered.map((i) => i.flashcard_id)).toEqual([t.flashcards[1]])

    const when = day()
    const rated = await ok(
      service.rpc('store_review_rating', {
        ...when,
        p_id: crypto.randomUUID(),
        p_member: learner.id,
        p_item: offered[0]!.item_id,
        p_rating: 'good',
        p_schedule: {},
        p_due_at: new Date(Date.now() + 86_400_000).toISOString(),
      }),
    )
    expect(rated).toMatchObject({ ends_review: true })
  })
})

describe('the review of an update', () => {
  const submitted = async () => {
    const t = await fullLesson()
    const updateId = await start(t.id)
    await update('lessons', { id: updateId }, { title: 'New' })
    expect(await send(updateId)).toBe('submitted')
    return { t, updateId }
  }
  const approve = async (id: string, v?: number) =>
    call(admin, 'approve_lesson', { p_lesson: id, p_version: v ?? (await version(id)) })
  const save = async (id: string) =>
    call(author, 'save_lesson_draft', { p_lesson_id: id, p_version: await version(id), p_basics: { title: 'Newer' } })
  const toReview = async () =>
    (await readAll((from, to) => admin.client.rpc('lessons_to_review').range(from, to))).rows as Row[]

  it('is approved only with the version that was read, and applies', async () => {
    const { t, updateId } = await submitted()
    expect((await toReview()).find((l) => l.id === updateId)).toMatchObject({ is_update: true, title: 'New' })
    expect(await approve(updateId, (await version(updateId)) - 1)).toBe('error ON021')
    expect(await stored('lessons', { id: t.id })).toMatchObject({ title: 'Lesson' })
    expect(await approve(updateId)).not.toEqual(expect.stringMatching(/^error/))
    expect(await stored('lessons', { id: t.id })).toMatchObject({ title: 'New', status: 'published', edition: 2 })
  })

  it('is withdrawn by a save', async () => {
    const { updateId } = await submitted()
    expect(await save(updateId)).not.toEqual(expect.stringMatching(/^error/))
    expect(await stored('lessons', { id: updateId })).toMatchObject({ submitted_at: null })
    expect(await approve(updateId)).toBe('error ON020')
  })

  it('is not approved with the old read once it was changed past the server and sent again', async () => {
    const { t, updateId } = await submitted()
    const read = await version(updateId)
    const setBack = () => author.client.from('lessons').update({ version: read }).eq('id', updateId)
    await ok(author.client.from('lessons').update({ title: 'Unseen' }).eq('id', updateId))
    expect((await setBack()).error?.code).toBe('23514')
    expect(await send(updateId)).toBe('submitted')
    expect((await setBack()).error?.code).toBe('23514')
    for (const [fn, note] of [
      ['approve_lesson', {}],
      ['decline_lesson', { p_note: 'No' }],
    ] as const)
      expect(await call(admin, fn, { p_lesson: updateId, p_version: read, ...note })).toBe('error ON021')
    expect((await stored('lessons', { id: t.id }))!.title).not.toBe('Unseen')
  })

  it('is withdrawn by a write that skips the server, which raises its version', async () => {
    const writes: ((id: string) => PromiseLike<{ error: { message: string } | null }>)[] = [
      (id) => author.client.from('lessons').update({ title: 'Unseen' }).eq('id', id),
      (id) => author.client.from('lesson_flashcards').update({ front: 'Unseen' }).eq('lesson_id', id),
      (id) => author.client.from('quiz_question_keys').delete().eq('lesson_id', id),
      (id) => author.client.from('lesson_activities').delete().eq('lesson_id', id).eq('kind', 'video'),
    ]
    for (const write of writes) {
      const { updateId } = await submitted()
      const read = await version(updateId)
      expect((await write(updateId)).error).toBeNull()
      expect(await stored('lessons', { id: updateId })).toMatchObject({ submitted_at: null, version: read + 1 })
      expect(await call(admin, 'approve_lesson', { p_lesson: updateId, p_version: read })).toBe('error ON020')
    }
  })

  it('is declined only with the version that was read', async () => {
    const { updateId } = await submitted()
    const p_version = (await version(updateId)) - 1
    expect(await call(admin, 'decline_lesson', { p_lesson: updateId, p_version, p_note: 'Fix it' })).toBe('error ON021')
  })

  it('can be declined, corrected and sent again', async () => {
    const { updateId } = await submitted()
    expect(
      await call(admin, 'decline_lesson', { p_lesson: updateId, p_version: await version(updateId), p_note: 'Fix it' }),
    ).not.toEqual(expect.stringMatching(/^error/))
    expect(await stored('lessons', { id: updateId })).toMatchObject({
      status: 'draft',
      submitted_at: null,
      decline_note: 'Fix it',
    })
    expect(await ok(author.client.from('lessons').select('decline_note').eq('id', updateId))).toHaveLength(1)
    expect(await save(updateId)).not.toEqual(expect.stringMatching(/^error/))
    expect(await send(updateId)).toBe('submitted')
    expect(await stored('lessons', { id: updateId })).toMatchObject({ declined_at: null, decline_note: null })
  })

  it('brings a declined shared lesson back for review', async () => {
    const t = await fullLesson('shared')
    expect(
      await call(admin, 'decline_lesson', { p_lesson: t.id, p_version: await version(t.id), p_note: 'Fix it' }),
    ).not.toEqual(expect.stringMatching(/^error/))
    expect(await send(await start(t.id))).toBe('updated')
    expect(await stored('lessons', { id: t.id })).toMatchObject({ declined_at: null, decline_note: null })
    expect((await toReview()).find((l) => l.id === t.id)).toMatchObject({ is_update: false })
  })

  it('is not listed once its lesson is deleted', async () => {
    const { t, updateId } = await submitted()
    await update('lessons', { id: t.id }, { is_deleted: true })
    expect((await toReview()).map((l) => l.id)).not.toContain(updateId)
  })
})

describe('a second update', () => {
  it('applies over retired positions, and a copy holds the parts in use only', async () => {
    const t = await fullLesson('shared')
    for (const body of ['Two', 'Three']) {
      const updateId = await start(t.id)
      const { slides, questions, flashcards } = await partsOf(updateId)
      await update('lesson_activities', { id: slides.id }, { content: slide(body) })
      await update(
        'quiz_questions',
        { id: questions[0]!.id },
        { content: { ...(questions[0]!.content as Row), prompt: body } },
      )
      await update('lesson_flashcards', { id: flashcards[0]!.id }, { front: body })
      expect(await send(updateId)).toBe('updated')
    }
    expect(await stored('lessons', { id: t.id })).toMatchObject({ edition: 3 })
    expect(await rows('lesson_activities', { lesson_id: t.id })).toHaveLength(5)
    const activities = await live('lesson_activities', t.id)
    expect(activities.map((a) => a.position)).toEqual([1, 2, 3])

    const copy = (await call(author, 'copy_lesson', { p_lesson: t.id })) as string
    expect((await rows('lesson_activities', { lesson_id: copy }, 'position')).map((a) => a.kind)).toEqual([
      'video',
      'slides',
      'quiz',
    ])
    expect((await rows('quiz_questions', { lesson_id: copy }, 'position')).map((q) => q.position)).toEqual([1, 2, 3])
    expect(await rows('quiz_question_keys', { lesson_id: copy }, 'question_id')).toHaveLength(3)
    expect((await rows('lesson_flashcards', { lesson_id: copy }, 'position')).map((f) => f.front)).toEqual([
      'Three',
      'Front 2',
    ])
  })
})

describe('optional activities', () => {
  const optional = (activityId: unknown, is_optional = true) =>
    update('lesson_activities', { id: activityId }, { is_optional })
  const done = async (who: Caller, lessonId: string) =>
    (await rows('activity_progress', { member_id: who.id, lesson_id: lessonId }, 'activity_id')).map(
      (r) => r.activity_id,
    )

  it('keeps a finished member finished when an optional step becomes required, and copies the flag', async () => {
    const [finished, partial] = await Promise.all([newCaller(), newCaller()])
    const t = await fullLesson()
    await optional(t.slidesId)
    await complete(finished, t.id, t.videoId)
    await complete(finished, t.id, t.quizId)
    await complete(partial, t.id, t.videoId)

    await applied(t, async ({ slides }) => {
      expect(slides.is_optional).toBe(true)
      await optional(slides.id, false)
    })

    expect((await liveIds(t.id)).activities).toEqual(t.activities)
    expect((await stored('lesson_activities', { id: t.slidesId }))!.is_optional).toBe(false)
    expect((await done(finished, t.id)).sort()).toEqual([...t.activities].sort())
    expect(await done(partial, t.id)).toEqual([t.videoId])
  })

  it('keeps the day a lesson was finished when the member did an optional step later', async () => {
    const who = await newCaller()
    const t = await fullLesson()
    await optional(t.slidesId)
    await optional(t.quizId)
    const at = (activity_id: unknown, created_at: string) =>
      insert('activity_progress', { member_id: who.id, lesson_id: t.id, activity_id, created_at })
    await at(t.videoId, '2026-01-01T08:00:00+00:00')
    await at(t.quizId, '2026-02-01T08:00:00+00:00')

    await applied(t, async ({ slides }) => optional(slides.id, false))

    const row = await stored('activity_progress', { member_id: who.id, activity_id: t.slidesId })
    expect(Date.parse(row!.created_at as string)).toBe(Date.parse('2026-01-01T08:00:00Z'))
  })

  it('records no untouched optional step after an update, a kept or a new one', async () => {
    const who = await newCaller()
    const t = await fullLesson()
    await optional(t.slidesId)
    await complete(who, t.id, t.videoId)
    await complete(who, t.id, t.quizId)

    await applied(t, async () => {})
    expect(await done(who, t.id)).not.toContain(t.slidesId)
    await applied(t, async ({ slides }) => update('lesson_activities', { id: slides.id }, { content: slide('Two') }))
    const [, newSlides] = (await live('lesson_activities', t.id)).map((r) => r.id)
    expect(newSlides).not.toBe(t.slidesId)
    expect((await stored('lesson_activities', { id: newSlides }))!.is_optional).toBe(true)
    expect(await done(who, t.id)).not.toContain(newSlides)
  })

  it('finishes a member who had the rest when a required step becomes optional', async () => {
    const who = await newCaller()
    const t = await fullLesson()
    for (const q of t.questions) await attempt(who, t.id, q)
    await complete(who, t.id, t.videoId)
    await complete(who, t.id, t.quizId)
    expect(await rows('review_items', { member_id: who.id })).toEqual([])

    await applied(t, async ({ slides }) => optional(slides.id))

    expect(await rows('review_items', { member_id: who.id })).toHaveLength(5)
    expect(await done(who, t.id)).not.toContain(t.slidesId)
  })

  it('lets the author set the flag on their draft', async () => {
    const id = await draftLesson({ created_by: author.id })
    const row = { lesson_id: id, kind: 'quiz', position: 1, is_optional: true }
    const made = (await ok(author.client.from('lesson_activities').insert(row).select().single())) as Row
    await ok(author.client.from('lesson_activities').update({ is_optional: false }).eq('id', made.id))
    expect((await stored('lesson_activities', { id: made.id }))!.is_optional).toBe(false)
  })
})
