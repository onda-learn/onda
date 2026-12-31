import postgres from 'postgres'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { author } from '@/server/agents/definitions'
import { runTool, type Conversation, type ImageStep } from '@/server/agents/tool'
import { tools } from '@/server/agents/tools'
import { agentRun } from '@/server/jobs/registry'
import { startWorker } from '@/server/worker/worker'
import { finalRun, messagesOf, scriptText, startRunOk } from '@/tests/support/agents'
import { draftLesson, newCaller, service, share, stored, type Caller } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

const databaseUrl = localStack().dbUrl
const sql = postgres(databaseUrl, { max: 4 })
afterAll(() => sql.end())

const call = (key: string, who: Caller, input: unknown, lessonId: string | null) =>
  runTool(tools[key]!, input, {
    sql,
    member: { id: who.id, isAdmin: false },
    agent: author,
    conversation: { lessonId, context: null } satisfies Conversation,
    loaded: new Set(),
    gates: new Map(),
    calls: 0,
  })
const empty = (who: Caller) => draftLesson({ created_by: who.id, title: null, goal: null })
const slide = (title: string) => ({ layout: 'points', title, points: ['One', 'Two'] })
const question = (prompt: string, correct_index = 1) => ({
  prompt,
  choices: [
    { text: 'A', explanation: 'Why A' },
    { text: 'B', explanation: 'Why B' },
  ],
  correct_index,
})
const slidesOf = async (lessonId: string) =>
  (await service.from('lesson_activities').select('content').eq('lesson_id', lessonId).eq('kind', 'slides')).data?.[0]
    ?.content.slides as { id: string; title: string }[]

describe('the draft tools act as the member (E11-REQ-25)', () => {
  it('reads and writes the draft of the conversation, and reports the new version', async () => {
    const who = await newCaller()
    const id = await empty(who)
    expect(await call('read_draft', who, {}, id)).toEqual({
      ok: true,
      value: {
        version: 1,
        title: null,
        goal: null,
        slides_label: { title: null, description: null },
        quiz_label: { title: null, description: null },
        slides_optional: false,
        quiz_optional: false,
        questions_shown: 1,
        slides: [],
        questions: [],
        flashcards: [],
        notes: [],
      },
    })
    expect(
      await call('set_lesson_basics', who, { version: 1, title: 'Feedback', goal: 'Say it well' }, id),
    ).toMatchObject({ ok: true, value: { version: 2 } })
    expect(await call('set_slides', who, { version: 2, slides: [slide('One'), slide('Two')] }, id)).toMatchObject({
      ok: true,
      value: { version: 3, saved: '2 slides' },
    })
    expect(await call('set_quiz', who, { version: 3, questions: [question('Q1')] }, id)).toMatchObject({
      ok: true,
      value: { version: 4 },
    })
    expect(await call('read_draft', who, {}, id)).toMatchObject({
      ok: true,
      value: {
        version: 4,
        title: 'Feedback',
        goal: 'Say it well',
        slides: [{ title: 'One' }, { title: 'Two' }],
        questions: [
          {
            prompt: 'Q1',
            choices: [
              { text: 'A', correct: false, explanation: 'Why A' },
              { text: 'B', correct: true, explanation: 'Why B' },
            ],
          },
        ],
      },
    })
  })

  it('names the slides and the quiz with their content or alone, and reads the names back', async () => {
    const who = await newCaller()
    const id = await empty(who)
    const labels = async () => {
      const read = (await call('read_draft', who, {}, id)) as { value: Record<string, unknown> }
      return [read.value.slides_label, read.value.quiz_label]
    }
    expect(await call('set_slides', who, { version: 1, title: 'Too early' }, id)).toMatchObject({ ok: false })
    const slides = [slide('One')]
    await call('set_slides', who, { version: 1, slides, title: 'The steps', description: 'What to say.' }, id)
    await call('set_quiz', who, { version: 2, questions: [question('Q1')], title: 'Try it' }, id)
    expect(await labels()).toEqual([
      { title: 'The steps', description: 'What to say.' },
      { title: 'Try it', description: null },
    ])
    expect(await call('set_quiz', who, { version: 3, title: 'Your turn' }, id)).toMatchObject({ ok: true })
    expect(await call('set_slides', who, { version: 4, description: null }, id)).toMatchObject({ ok: true })
    expect(await labels()).toEqual([
      { title: 'The steps', description: null },
      { title: 'Your turn', description: null },
    ])
    expect(await slidesOf(id)).toHaveLength(1)
    expect(await call('set_quiz', who, { version: 5 }, id)).toMatchObject({ ok: false, code: 'invalid_content' })
  })

  it('makes the slides or the quiz optional, keeps it through other saves, and reads it back', async () => {
    const who = await newCaller()
    const id = await empty(who)
    const optional = async () => {
      const read = (await call('read_draft', who, {}, id)) as { value: Record<string, unknown> }
      return [read.value.slides_optional, read.value.quiz_optional]
    }
    await call('set_slides', who, { version: 1, slides: [slide('One')] }, id)
    await call('set_quiz', who, { version: 2, questions: [question('Q1')] }, id)
    expect(await call('set_slides', who, { version: 3, is_optional: true }, id)).toMatchObject({
      ok: true,
      value: { version: 4, saved: 'slides optional' },
    })
    await call('set_slides', who, { version: 4, slides: [slide('Two')] }, id)
    expect(await optional()).toEqual([true, false])
    expect(await call('set_quiz', who, { version: 5, is_optional: true }, id)).toMatchObject({
      ok: true,
      value: { saved: 'quiz optional' },
    })
    expect(await optional()).toEqual([true, true])
  })

  it('sets how many questions one learner gets, keeps it through other saves, and reads it back', async () => {
    const who = await newCaller()
    const id = await empty(who)
    const shown = async () =>
      ((await call('read_draft', who, {}, id)) as { value: { questions_shown: number } }).value.questions_shown
    expect(await call('set_quiz', who, { version: 1, questions_shown: 2 }, id)).toMatchObject({ ok: false })
    await call('set_quiz', who, { version: 1, questions: [question('Q1'), question('Q2')] }, id)
    expect(await shown()).toBe(1)
    expect(await call('set_quiz', who, { version: 2, questions_shown: 2 }, id)).toMatchObject({
      ok: true,
      value: { version: 3, saved: '2 questions per visit' },
    })
    await call('set_quiz', who, { version: 3, questions: [question('Q3')] }, id)
    await call('set_quiz', who, { version: 4, title: 'Try it' }, id)
    expect(await shown()).toBe(2)
    expect(await call('set_quiz', who, { version: 5, questions_shown: 21 }, id)).toMatchObject({ ok: false })
  })

  it('keeps a slide and its image when the model passes its id and omits the image', async () => {
    const who = await newCaller()
    const id = await empty(who)
    await call('set_slides', who, { version: 1, slides: [slide('One'), slide('Two')] }, id)
    const [first, second] = await slidesOf(id)
    // No foreign key guards an image's file (lesson-activities data model).
    const image = { file_id: crypto.randomUUID(), alt: 'Alt' }
    const content = (
      await service.from('lesson_activities').select('content').eq('lesson_id', id).eq('kind', 'slides').single()
    ).data!.content
    content.slides[0].image = image
    await service.from('lesson_activities').update({ content }).eq('lesson_id', id).eq('kind', 'slides')
    expect(
      await call(
        'set_slides',
        who,
        { version: 2, slides: [{ ...slide('One shorter'), id: first!.id }, slide('New')] },
        id,
      ),
    ).toMatchObject({ ok: true })
    const after = (
      await service.from('lesson_activities').select('content').eq('lesson_id', id).eq('kind', 'slides').single()
    ).data!.content.slides
    expect(after[0]).toMatchObject({ id: first!.id, title: 'One shorter', image })
    expect(after[1].id).not.toBe(second!.id)
    expect(
      ((await call('read_draft', who, {}, id)) as { value: { slides: { has_image?: boolean }[] } }).value.slides[0]!
        .has_image,
    ).toBe(true)
  })

  it('set_slide changes one slide by id, keeps its image and every other slide, and reports the version', async () => {
    const who = await newCaller()
    const id = await empty(who)
    await call('set_slides', who, { version: 1, slides: [slide('One'), slide('Two'), slide('Three')] }, id)
    const before = await slidesOf(id)
    const image = { file_id: crypto.randomUUID(), alt: 'Alt' }
    const content = (
      await service.from('lesson_activities').select('content').eq('lesson_id', id).eq('kind', 'slides').single()
    ).data!.content
    content.slides[1].image = image
    await service.from('lesson_activities').update({ content }).eq('lesson_id', id).eq('kind', 'slides')
    expect(
      await call(
        'set_slide',
        who,
        { version: 2, slide_id: before[1]!.id, slide: { ...slide('Two shorter'), points: ['Only'] } },
        id,
      ),
    ).toMatchObject({ ok: true, value: { version: 3, saved: 'slide 2' } })
    const after = (
      await service.from('lesson_activities').select('content').eq('lesson_id', id).eq('kind', 'slides').single()
    ).data!.content.slides
    expect(after[1]).toMatchObject({ id: before[1]!.id, title: 'Two shorter', points: ['Only'], image })
    expect(after[2]).toMatchObject({ id: before[2]!.id, title: 'Three', points: ['One', 'Two'] })
    expect(after[0]).toMatchObject({ points: ['One', 'Two'] })
  })

  it('set_slide finds no slide that is not in the draft, no draft of another member, and refuses a stale version', async () => {
    const who = await newCaller()
    const other = await newCaller()
    const id = await empty(who)
    await call('set_slides', who, { version: 1, slides: [slide('One')] }, id)
    const [first] = await slidesOf(id)
    expect(
      await call('set_slide', who, { version: 2, slide_id: crypto.randomUUID(), slide: slide('X') }, id),
    ).toMatchObject({ ok: false, code: 'slide_not_found' })
    expect(await call('set_slide', other, { version: 2, slide_id: first!.id, slide: slide('X') }, id)).toMatchObject({
      ok: false,
      code: 'not_found',
    })
    expect(await call('set_slide', who, { version: 1, slide_id: first!.id, slide: slide('X') }, id)).toMatchObject({
      ok: false,
      code: 'stale_version',
    })
    expect((await slidesOf(id))[0]!.title).toBe('One')
    expect(await stored('lessons', { id })).toMatchObject({ version: 2 })
  })

  it('finds no draft of another member, a shared lesson, or a conversation with no lesson', async () => {
    const who = await newCaller()
    const other = await newCaller()
    const mine = await empty(who)
    expect(await call('read_draft', other, {}, mine)).toMatchObject({ ok: false, code: 'not_found' })
    expect(await call('set_slides', other, { version: 1, slides: [slide('X')] }, mine)).toMatchObject({
      ok: false,
      code: 'not_found',
    })
    const shared = await draftLesson({ created_by: who.id })
    await share(shared)
    expect(await call('read_draft', who, {}, shared)).toMatchObject({ ok: false, code: 'not_found' })
    expect(await call('read_draft', other, {}, shared)).toMatchObject({ ok: false, code: 'not_found' })
    expect(await call('set_lesson_basics', who, { version: 1, title: 'x' }, shared)).toMatchObject({
      ok: false,
      code: 'not_found',
    })
    expect(await call('read_draft', who, {}, null)).toMatchObject({ ok: false, code: 'no_lesson' })
    expect(await stored('lessons', { id: mine })).toMatchObject({ version: 1 })
  })

  it('tells the model to read again on a stale version, and saves nothing', async () => {
    const who = await newCaller()
    const id = await empty(who)
    await call('set_lesson_basics', who, { version: 1, title: 'First' }, id)
    const stale = await call('set_slides', who, { version: 1, slides: [slide('X')] }, id)
    expect(stale).toMatchObject({ ok: false, code: 'stale_version' })
    expect(JSON.stringify(stale)).toContain('read_draft')
    expect(await slidesOf(id)).toBeUndefined()
  })

  it('refuses slides that fail the schema with the rule, and takes no lesson or image from the model', async () => {
    const who = await newCaller()
    const id = await empty(who)
    expect(
      await call('set_slides', who, { version: 1, slides: [{ layout: 'points', title: 'T', points: [] }] }, id),
    ).toMatchObject({ ok: false, code: 'invalid_arguments' })
    expect(
      await call(
        'set_slides',
        who,
        { version: 1, slides: [{ layout: 'image', image: { file_id: crypto.randomUUID(), alt: 'x' } }] },
        id,
      ),
    ).toMatchObject({ ok: false, code: 'invalid_arguments' })
    expect(await call('set_slides', who, { version: 1, lesson_id: id, slides: [slide('X')] }, id)).toMatchObject({
      ok: false,
      code: 'invalid_arguments',
    })
    expect(await call('set_slides', who, { version: 1, slides: [{ layout: 'title', title: ' ' }] }, id)).toMatchObject({
      ok: false,
      code: 'invalid_arguments',
    })
    expect(await call('set_quiz', who, { version: 1, questions: [question('Q', 2)] }, id)).toMatchObject({
      ok: false,
      code: 'invalid_content',
    })
    expect(await stored('lessons', { id })).toMatchObject({ version: 1 })
  })
})

describe('the flashcard and note tools of the author agent', () => {
  const card = (n: number) => ({ front: `Front ${n}`, back: `Back ${n}` })
  type Draft = { version: number; flashcards: unknown[]; notes: { id: string; opening: string }[] }
  const draft = async (who: Caller, id: string) => {
    const read = await call('read_draft', who, {}, id)
    if (!read.ok) throw new Error(read.code)
    return read.value as Draft
  }

  it('saves the flashcards in order, and refuses a stale version and an eleventh card', async () => {
    const who = await newCaller()
    const id = await empty(who)
    expect(await call('set_flashcards', who, { version: 1, flashcards: [card(1), card(2)] }, id)).toMatchObject({
      ok: true,
      value: { version: 2, saved: '2 flashcards' },
    })
    expect(await call('set_flashcards', who, { version: 1, flashcards: [card(3)] }, id)).toMatchObject({
      ok: false,
      code: 'stale_version',
    })
    const eleven = Array.from({ length: 11 }, (_, n) => card(n))
    expect(await call('set_flashcards', who, { version: 2, flashcards: eleven }, id)).toMatchObject({
      ok: false,
      code: 'invalid_arguments',
    })
    expect(await draft(who, id)).toMatchObject({ version: 2, flashcards: [card(1), card(2)] })
  })

  it('adds a note, shows its opening, reads it in full and removes it', async () => {
    const who = await newCaller()
    const id = await empty(who)
    const text = `Start ${'x'.repeat(200)} end`
    expect(await call('add_note', who, { version: 1, text }, id)).toMatchObject({
      ok: true,
      value: { version: 2, saved: 'note added' },
    })
    const [note] = (await draft(who, id)).notes
    expect(note!.opening).toBe(text.slice(0, 80))
    expect(await call('read_notes', who, {}, id)).toEqual({ ok: true, value: { notes: [{ id: note!.id, text }] } })
    expect(await call('remove_note', who, { version: 2, note_id: note!.id }, id)).toMatchObject({
      ok: true,
      value: { version: 3, saved: 'note removed' },
    })
    expect((await draft(who, id)).notes).toEqual([])
  })

  it('refuses a fourth note', async () => {
    const who = await newCaller()
    const id = await empty(who)
    for (const version of [1, 2, 3]) await call('add_note', who, { version, text: `Note ${version}` }, id)
    expect(await call('add_note', who, { version: 4, text: 'One more' }, id)).toMatchObject({
      ok: false,
      code: 'invalid_content',
    })
    expect((await draft(who, id)).notes.map((n) => n.opening)).toEqual(['Note 1', 'Note 2', 'Note 3'])
  })

  it('shows no notes to another member, and needs a draft', async () => {
    const who = await newCaller()
    const other = await newCaller()
    const id = await empty(who)
    await call('add_note', who, { version: 1, text: 'Mine' }, id)
    expect(await call('read_notes', other, {}, id)).toMatchObject({ ok: false, code: 'not_found' })
    expect(await call('read_notes', who, {}, null)).toMatchObject({ ok: false, code: 'no_lesson' })
  })
})

// The image tool calls the image model and stores a file, so it needs an image model (the scripted one) and the service key,
// as the worker has them.
describe('the image tool of the author agent (E11-REQ-62, 63, 64)', () => {
  const stack = localStack()
  beforeEach(() => {
    vi.stubEnv('ONDA_MODEL_IMAGE', 'scripted')
    vi.stubEnv('SUPABASE_URL', stack.url)
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', stack.publishableKey)
    vi.stubEnv('SUPABASE_SECRET_KEY', stack.secretKey)
  })
  afterEach(() => vi.unstubAllEnvs())

  const generate = (who: Caller, lessonId: string | null, input: unknown, imageSteps: ImageStep[] = []) =>
    runTool(tools.generate_slide_image!, input, {
      sql,
      member: { id: who.id, isAdmin: false },
      agent: author,
      conversation: { lessonId, context: null },
      loaded: new Set(),
      gates: new Map(),
      calls: 0,
      imageSteps,
    })
  const files = async (who: Caller) =>
    ((await service.from('files').select('id').eq('created_by', who.id).eq('purpose', 'slide_image')).data ?? []).length
  const withSlides = async (who: Caller) => {
    const id = await empty(who)
    await call('set_slides', who, { version: 1, slides: [slide('One'), slide('Two')] }, id)
    return { id, slides: await slidesOf(id) }
  }

  it('stores one verified file, sets it on that slide with the alt text, keeps the other slides, and returns no URL', async () => {
    const who = await newCaller()
    const { id, slides } = await withSlides(who)
    const steps: ImageStep[] = []
    const done = await generate(
      who,
      id,
      { version: 2, slide_id: slides[1]!.id, image_prompt: 'A calm lake at dawn', alt: 'A calm lake' },
      steps,
    )
    expect(done).toMatchObject({ ok: true, value: { version: 3, saved: 'image' } })
    const fileId = (done as { value: { file_id: string } }).value.file_id
    expect(JSON.stringify(done)).not.toMatch(/https?:|token|signed/i)
    expect(await stored('files', { id: fileId })).toMatchObject({
      purpose: 'slide_image',
      status: 'verified',
      created_by: who.id,
      media_type: 'image/png',
    })
    const after = (
      await service.from('lesson_activities').select('content').eq('lesson_id', id).eq('kind', 'slides').single()
    ).data!.content.slides
    expect(after[0].image).toBeUndefined()
    expect(after[1]).toMatchObject({ id: slides[1]!.id, title: 'Two', image: { file_id: fileId, alt: 'A calm lake' } })
    // The call is reported for the run to store as a step.
    expect(steps).toHaveLength(1)
    expect(steps[0]).toMatchObject({ model: 'scripted' })
  })

  it('refuses a stale version, an unknown slide and a prompt that names the member, before any image is made', async () => {
    const who = await newCaller()
    await service.from('members').update({ display_name: 'Trang Nguyễn', nickname: 'Mimi' }).eq('id', who.id)
    const { id, slides } = await withSlides(who)
    const before = await files(who)
    const ok = { version: 2, slide_id: slides[0]!.id, image_prompt: 'A lake', alt: 'A lake' }
    expect(await generate(who, id, { ...ok, version: 1 })).toMatchObject({ ok: false, code: 'stale_version' })
    expect(await generate(who, id, { ...ok, slide_id: crypto.randomUUID() })).toMatchObject({
      ok: false,
      code: 'slide_not_found',
    })
    expect(await generate(who, id, { ...ok, image_prompt: 'A picture for mimi, please' })).toMatchObject({
      ok: false,
      code: 'prompt_has_name',
    })
    expect(await generate(who, id, { ...ok, image_prompt: 'Trang Nguyễn on a hill' })).toMatchObject({
      ok: false,
      code: 'prompt_has_name',
    })
    // A word that only holds the name is not the name.
    expect(await generate(who, id, { ...ok, image_prompt: 'A mimicking bird' })).toMatchObject({ ok: true })
    expect(await files(who)).toBe(before + 1)
  })

  it("refuses another member's draft and a conversation with no draft", async () => {
    const who = await newCaller()
    const other = await newCaller()
    const { id, slides } = await withSlides(who)
    const input = { version: 2, slide_id: slides[0]!.id, image_prompt: 'A lake', alt: 'A lake' }
    expect(await generate(other, id, input)).toMatchObject({ ok: false, code: 'not_found' })
    expect(await generate(who, null, input)).toMatchObject({ ok: false, code: 'no_lesson' })
    expect(await files(other)).toBe(0)
  })

  it('refuses the 21st image of the day with a code the model can tell the author, and changes nothing', async () => {
    const who = await newCaller()
    const { id, slides } = await withSlides(who)
    const rows = Array.from({ length: 20 }, () => ({
      purpose: 'slide_image',
      filename: 'a.png',
      media_type: 'image/png',
      size_bytes: 10,
      created_by: who.id,
    }))
    expect((await service.from('files').insert(rows)).error).toBeNull()
    const refused = await generate(who, id, {
      version: 2,
      slide_id: slides[0]!.id,
      image_prompt: 'A lake',
      alt: 'A lake',
    })
    expect(refused).toMatchObject({ ok: false, code: 'daily_limit' })
    expect(await files(who)).toBe(20)
    expect(await stored('lessons', { id })).toMatchObject({ version: 2 })
  })

  it('is not callable while no image model is configured', async () => {
    vi.stubEnv('ONDA_MODEL_IMAGE', '')
    const who = await newCaller()
    const { id, slides } = await withSlides(who)
    expect(
      await generate(who, id, { version: 2, slide_id: slides[0]!.id, image_prompt: 'A lake', alt: 'A lake' }),
    ).toMatchObject({ ok: false, code: 'not_allowed' })
    expect(await files(who)).toBe(0)
  })

  it('keeps a slide of the image layout and its picture when set_slides passes its id, and refuses a new one that has none', async () => {
    const who = await newCaller()
    const { id, slides } = await withSlides(who)
    const made = await generate(who, id, { version: 2, slide_id: slides[0]!.id, image_prompt: 'A lake', alt: 'A lake' })
    const fileId = (made as { value: { file_id: string } }).value.file_id
    // The slide becomes an image slide, as an upload and a hand edit could make it.
    const content = (
      await service.from('lesson_activities').select('content').eq('lesson_id', id).eq('kind', 'slides').single()
    ).data!.content
    content.slides[0] = { id: slides[0]!.id, layout: 'image', title: 'The lake', image: content.slides[0].image }
    await service.from('lesson_activities').update({ content }).eq('lesson_id', id).eq('kind', 'slides')
    await service.from('lessons').update({ version: 4 }).eq('id', id)
    const read = await call('read_draft', who, {}, id)
    expect(read).toMatchObject({
      ok: true,
      value: { slides: [{ layout: 'image', has_image: true }, { title: 'Two' }] },
    })
    expect(
      await call(
        'set_slides',
        who,
        {
          version: 4,
          slides: [
            { id: slides[0]!.id, layout: 'image', caption: 'At dawn' },
            { id: slides[1]!.id, ...slide('Two') },
          ],
        },
        id,
      ),
    ).toMatchObject({ ok: true })
    const after = (
      await service.from('lesson_activities').select('content').eq('lesson_id', id).eq('kind', 'slides').single()
    ).data!.content.slides
    expect(after[0]).toMatchObject({ layout: 'image', caption: 'At dawn', image: { file_id: fileId, alt: 'A lake' } })
    expect(
      await call('set_slides', who, { version: 5, slides: [{ layout: 'image', title: 'No picture' }] }, id),
    ).toMatchObject({ ok: false, code: 'invalid_content' })
  })
})

describe('a run of the author agent (E11-REQ-22)', () => {
  let stopWorker: () => Promise<void>
  beforeAll(async () => {
    stopWorker = (await startWorker([agentRun], { databaseUrl, instanceName: `it-${crypto.randomUUID()}` })).stop
  })
  afterAll(() => stopWorker())
  beforeEach(() => {
    vi.stubEnv('ONDA_MODEL_DIALOGUE', 'scripted')
    vi.stubEnv('ONDA_MODEL_TOOL_HEAVY', 'scripted')
  })
  afterEach(() => vi.unstubAllEnvs())

  it('writes the title, the goal, the slides and the quiz into the draft, in the tool class', async () => {
    const who = await newCaller()
    const id = await empty(who)
    const text = scriptText({
      reply: 'I wrote a first draft.',
      tools: [
        { name: 'read_draft' },
        { name: 'set_lesson_basics', input: { version: 1, title: 'Give feedback', goal: 'Say what you saw first' } },
        { name: 'load_skill', input: { name: 'designing-slides' } },
        {
          name: 'set_slides',
          input: { version: 2, slides: [{ layout: 'title', title: 'Feedback' }, slide('Steps'), slide('Why')] },
        },
        { name: 'load_skill', input: { name: 'writing-quiz-questions' } },
        { name: 'set_quiz', input: { version: 3, questions: [question('Which first?', 0), question('Then?', 1)] } },
      ],
    })
    const runId = await startRunOk(who, text, { agentKey: 'author', lessonId: id })
    const run = await finalRun(who, runId)
    expect(run).toMatchObject({ status: 'completed', agent_key: 'author' })
    expect(await stored('lessons', { id })).toMatchObject({
      title: 'Give feedback',
      goal: 'Say what you saw first',
      version: 4,
      status: 'draft',
    })
    expect(await slidesOf(id)).toHaveLength(3)
    const questions = (
      await service.from('quiz_questions').select('id, content, position').eq('lesson_id', id).order('position')
    ).data!
    const keys = (await service.from('quiz_question_keys').select('question_id, key').eq('lesson_id', id)).data!
    expect(questions).toHaveLength(2)
    for (const [i, q] of questions.entries()) {
      const key = keys.find((k) => k.question_id === q.id)!.key
      expect(key.correct_choice_id).toBe(q.content.choices[i].id)
      expect(Object.keys(key.explanations).sort()).toEqual(q.content.choices.map((c: { id: string }) => c.id).sort())
    }
    const steps =
      (await sql`select kind, key, model_class from public.agent_run_steps where run_id = ${runId} order by position`) as unknown as {
        kind: string
        key: string | null
        model_class: string | null
      }[]
    expect(steps.filter((s) => s.kind === 'tool_call').map((s) => s.key)).toEqual([
      'read_draft',
      'set_lesson_basics',
      'set_slides',
      'set_quiz',
    ])
    expect(new Set(steps.filter((s) => s.kind === 'model_call').map((s) => s.model_class))).toEqual(
      new Set(['tool-heavy']),
    )
  })

  it('refuses set_flashcards until the skill is loaded', async () => {
    const who = await newCaller()
    const id = await empty(who)
    const set = { name: 'set_flashcards', input: { version: 1, flashcards: [{ front: 'F', back: 'B' }] } }
    const text = scriptText({
      reply: 'done',
      tools: [set, { name: 'load_skill', input: { name: 'writing-flashcards' } }, set],
    })
    const runId = await startRunOk(who, text, { agentKey: 'author', lessonId: id })
    const run = await finalRun(who, runId)
    expect(run).toMatchObject({ status: 'completed' })
    const steps =
      await sql`select kind, key, error_code from public.agent_run_steps where run_id = ${runId} and kind <> 'model_call' order by position`
    expect(steps.map((s) => [s.kind, s.key, s.error_code])).toEqual([
      ['tool_call', 'set_flashcards', 'skill_not_loaded'],
      ['skill_load', 'writing-flashcards', null],
      ['tool_call', 'set_flashcards', null],
    ])
    const refusal = (await messagesOf(who, run.conversation_id)).find((m) => m.role === 'tool')
    expect(JSON.stringify(refusal!.content)).toContain('writing-flashcards')
    expect(await stored('lessons', { id })).toMatchObject({ version: 2 })
  })

  it('makes an image when the model asks, and stores the image call as a step of its own (ADR-0036 decision 7)', async () => {
    vi.stubEnv('ONDA_MODEL_IMAGE', 'scripted')
    vi.stubEnv('SUPABASE_URL', localStack().url)
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', localStack().publishableKey)
    vi.stubEnv('SUPABASE_SECRET_KEY', localStack().secretKey)
    const who = await newCaller()
    const id = await empty(who)
    await call('set_slides', who, { version: 1, slides: [slide('One')] }, id)
    const [first] = await slidesOf(id)
    const text = scriptText({
      reply: 'Slide 1 has a picture.',
      tools: [
        { name: 'read_draft' },
        {
          name: 'generate_slide_image',
          input: { version: 2, slide_id: first!.id, image_prompt: 'A calm lake', alt: 'A lake' },
        },
      ],
    })
    const runId = await startRunOk(who, text, { agentKey: 'author', lessonId: id })
    expect(await finalRun(who, runId)).toMatchObject({ status: 'completed' })
    expect((await slidesOf(id))[0]).toMatchObject({ image: { alt: 'A lake' } })
    const steps =
      (await sql`select position, kind, key, model_class, model, input_tokens, error_code from public.agent_run_steps where run_id = ${runId} order by position`) as unknown as {
        position: number
        kind: string
        key: string | null
        model_class: string | null
        model: string | null
        input_tokens: number | null
        error_code: string | null
      }[]
    const image = steps.find((st) => st.model_class === 'image')!
    expect(image).toMatchObject({ kind: 'model_call', model: 'scripted', input_tokens: null })
    // It comes before the tool step that made it, and the positions are one run of numbers.
    expect(steps.findIndex((st) => st === image)).toBeLessThan(
      steps.findIndex((st) => st.key === 'generate_slide_image'),
    )
    expect(steps.map((st) => st.position)).toEqual(steps.map((_, i) => i + 1))
    expect(steps.find((st) => st.key === 'generate_slide_image')).toMatchObject({ kind: 'tool_call', error_code: null })
  })

  it("opens one conversation for each draft, apart from Mây's conversation of the lesson", async () => {
    const who = await newCaller()
    const a = await empty(who)
    const b = await empty(who)
    await startRunOk(who, scriptText({ reply: 'one' }), { agentKey: 'author', lessonId: a })
    await startRunOk(who, scriptText({ reply: 'two' }), { agentKey: 'author', lessonId: b })
    const conversations = (
      await service.from('agent_conversations').select('lesson_id, agent_key').eq('member_id', who.id)
    ).data!
    expect(conversations.map((c) => [c.agent_key, c.lesson_id]).sort()).toEqual(
      [
        ['author', a],
        ['author', b],
      ].sort(),
    )
  })
})
