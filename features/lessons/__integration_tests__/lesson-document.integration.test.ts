import { beforeAll, describe, expect, it, vi } from 'vitest'
import { GET as showRoute, PUT as saveRoute } from '@/app/api/v1/lessons/[id]/route'
import {
  createLesson,
  deleteLesson,
  readLesson,
  saveLesson,
  shareOwnLesson,
  startOwnUpdate,
} from '@/features/lessons/services/lesson-document'
import { POST as updateRoute } from '@/app/api/v1/lessons/[id]/update/route'
import { pageMyLessons } from '@/features/lessons/services/member-lessons'
import { parseListQuery } from '@/server/api/list-query'
import { saveLessonSchema, type LessonSave } from '@/server/lessons/lesson-document'
import { ownFiles } from '@/server/privileged/member-files'
import { lessonImageFacts } from '@/server/privileged/slide-images'
import {
  callers,
  insert,
  lessonTree,
  newReference,
  service,
  setMember,
  stored,
  update,
  type Caller,
  type Callers,
} from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

vi.mock('server-only', () => ({}))
const local = localStack()
process.env.SUPABASE_URL = local.url
process.env.SUPABASE_PUBLISHABLE_KEY = local.publishableKey
process.env.SUPABASE_SECRET_KEY = local.secretKey

let c: Callers
beforeAll(async () => {
  c = await callers()
})

const facts = (contents: unknown[]) => lessonImageFacts(service, contents)
const reads = {
  imageFacts: facts,
  ownFiles: (memberId: string, purpose: 'slide_image' | 'video', ids: string[]) =>
    ownFiles(service, memberId, purpose, ids),
}
const create = (who: Caller, id: string, language?: string) => createLesson(who.client, who.id, { id, language }, facts)
const read = (who: Caller, id: string) => readLesson(who.client, who.id, id, facts)
const save = (who: Caller, id: string, body: LessonSave) =>
  saveLesson(who.client, who.id, id, saveLessonSchema.parse(body), reads)
const share = (who: Caller, id: string) => shareOwnLesson(who.client, who.id, id, facts)
const remove = (who: Caller, id: string) => deleteLesson(who.client, who.id, id)

const data = <T>(r: { success: true; data: T } | { success: false; error: string; issues?: unknown }): T => {
  if (!r.success) throw new Error(`${r.error}: ${JSON.stringify(r.issues)}`)
  return r.data
}
const draft = async (who: Caller = c.member) => data(await create(who, crypto.randomUUID(), 'en')).id

const video = { kind: 'video' as const, source: { link: 'https://youtu.be/dQw4w9WgXcQ' } }
const slides = {
  kind: 'slides' as const,
  slides: [{ layout: 'points', title: 'Open', points: ['Start with how'] }],
}
const question = (prompt = 'Which is open?') => ({
  prompt,
  choices: [
    { text: 'How did it go?', explanation: 'It invites a story.', correct: true },
    { text: 'Did it go well?', explanation: 'Yes or no ends it.', correct: false },
  ],
})
const quiz = { kind: 'quiz' as const, questions: [question()] }
const complete = { version: 1, title: 'Ask', goal: 'Ask open questions', activities: [video, quiz] }

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any
const parts = async (id: string, who: Caller = c.member) => data(await read(who, id)).activities as Any[]

describe('creating a draft', () => {
  it('stores one empty draft, and returns it again for the same id', async () => {
    const id = crypto.randomUUID()
    const first = data(await create(c.member, id, 'vi'))
    expect(first).toMatchObject({
      id,
      version: 1,
      status: 'draft',
      language: 'vi',
      activities: [],
      title: null,
      goal: null,
    })
    expect(first.path).toBe(`/lessons/${id}`)
    expect(data(await create(c.member, id, 'en'))).toEqual(first)
    expect(await create(c.other, id)).toEqual({ success: false, error: 'conflict' })
  })

  it('takes the interface language of the author when none is named', async () => {
    await setMember(c.other.id, { locale: 'vi' })
    expect(data(await create(c.other, crypto.randomUUID())).language).toBe('vi')
  })
})

describe('reading a draft', () => {
  it('gives every part to the author only', async () => {
    const t = await lessonTree({ authorId: c.member.id })
    expect(data(await read(c.member, t.lessonId)).notes).toEqual([{ id: t.sourceId, text: 'Note' }])
    expect(await read(c.other, t.lessonId)).toEqual({ success: false, error: 'not_found' })
    expect(await read(c.admin, t.lessonId)).toEqual({ success: false, error: 'not_found' })
    expect(await read(c.member, 'not-an-id')).toEqual({ success: false, error: 'not_found' })
  })

  it('answers a suspended member as unauthenticated', async () => {
    const { data: session } = await c.suspended.client.auth.getSession()
    const request = new Request('http://onda.test/api/v1/lessons/x', {
      headers: { Authorization: `Bearer ${session.session!.access_token}` },
    })
    const response = await showRoute(request, { params: Promise.resolve({ id: crypto.randomUUID() }) })
    expect([response.status, await response.json()]).toEqual([401, { success: false, error: 'unauthenticated' }])
  })
})

describe('saving a draft', () => {
  it('stores every part in the order sent, and reads it back', async () => {
    const id = await draft()
    const saved = data(
      await save(c.member, id, {
        version: 1,
        title: 'Ask open questions',
        goal: 'Ask a question that opens a talk.',
        activities: [
          { ...video, title: 'One', description: 'First' },
          { ...quiz, questionsShown: 2, questions: [question('A?'), question('B?')] },
          { ...video, source: { link: 'https://vimeo.com/76979871' } },
          slides,
        ],
        flashcards: [{ front: 'F', back: 'B' }],
        notes: [{ text: 'Source' }],
      }),
    )
    expect(saved).toEqual({ version: 2, unmet: [] })
    const lesson = data(await read(c.member, id))
    const activities = lesson.activities as Any[]
    expect(activities.map((a) => a.kind)).toEqual(['video', 'quiz', 'video', 'slides'])
    expect(activities[0]).toMatchObject({ title: 'One', description: 'First', source: video.source })
    expect(activities[1]).toMatchObject({ questionsShown: 2, questions: [{ prompt: 'A?' }, { prompt: 'B?' }] })
    expect(activities[1].questions[0].choices[0]).toMatchObject({ correct: true, explanation: 'It invites a story.' })
    expect(lesson.flashcards).toEqual([{ front: 'F', back: 'B' }])
    expect(lesson.notes).toMatchObject([{ text: 'Source' }])

    // The title alone leaves every other part.
    expect(data(await save(c.member, id, { version: 2, title: 'New' })).version).toBe(3)
    expect(data(await read(c.member, id))).toEqual({ ...lesson, version: 3, title: 'New' })

    // Ids that are sent back stay, in the new order.
    const questions = [...activities[1].questions].reverse()
    data(
      await save(c.member, id, {
        version: 3,
        activities: [
          { id: activities[1].id, kind: 'quiz', questions },
          { id: activities[0].id, kind: 'video' },
        ],
        notes: [{ id: lesson.notes[0]!.id, text: 'Changed' }],
      }),
    )
    const after = await parts(id)
    expect(after.map((a) => a.id)).toEqual([activities[1].id, activities[0].id])
    expect(after[0].questions).toEqual(questions)
    expect(after[1]).toEqual(activities[0])
    expect(data(await read(c.member, id)).notes).toEqual([{ id: lesson.notes[0]!.id, text: 'Changed' }])
  })

  it('keeps, replaces and removes references, apart from the notes', async () => {
    const id = await draft()
    const notes = [{ text: 'Private' }]
    data(await save(c.member, id, { version: 1, notes, references: [{ title: ' One ', text: ' Body ' }] }))
    const first = data(await read(c.member, id))
    expect(first.references).toEqual([{ id: expect.any(String), title: 'One', text: 'Body' }])
    const [held] = first.references

    data(await save(c.member, id, { version: 2, title: 'New', notes: [] }))
    expect(data(await read(c.member, id))).toMatchObject({ references: first.references, notes: [] })

    data(await save(c.member, id, { version: 3, notes }))
    const kept = data(await read(c.member, id)).notes
    const changed = { id: held!.id, title: 'Two', text: 'Changed' }
    data(await save(c.member, id, { version: 4, references: [changed] }))
    expect(data(await read(c.member, id))).toMatchObject({ references: [changed], notes: kept })

    data(await save(c.member, id, { version: 5, references: [] }))
    expect(data(await read(c.member, id))).toMatchObject({ references: [], notes: kept })
  })

  it('keeps the references in the order of the last save', async () => {
    const id = await draft()
    const titles = async () => data(await read(c.member, id)).references.map((r) => r.title)
    const references = ['1', '2', '3', '4', '5'].map((title) => ({ title, text: 'Body' }))
    data(await save(c.member, id, { version: 1, references }))
    expect(await titles()).toEqual(['1', '2', '3', '4', '5'])
    const held = data(await read(c.member, id)).references
    data(await save(c.member, id, { version: 2, references: held.toReversed() }))
    expect(await titles()).toEqual(['5', '4', '3', '2', '1'])
  })

  it('takes five full Vietnamese references over the public address', async () => {
    const id = await draft()
    const { data: session } = await c.member.client.auth.getSession()
    const headers = { Authorization: `Bearer ${session.session!.access_token}`, 'Content-Type': 'application/json' }
    const references = Array.from({ length: 5 }, () => ({ title: 'ề'.repeat(120), text: 'ề'.repeat(30_000) }))
    const request = new Request(`http://onda.test/api/v1/lessons/${id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ version: 1, references }),
    })
    expect((await saveRoute(request, { params: Promise.resolve({ id }) })).status).toBe(200)
    expect(data(await read(c.member, id)).references).toHaveLength(5)
  })

  it('changes no note through a reference that names its id', async () => {
    const t = await lessonTree({ authorId: c.member.id })
    const other = await lessonTree({ authorId: c.member.id })
    const foreign = await newReference(other.lessonId)
    for (const source of [t.sourceId, foreign]) {
      const { version } = data(await read(c.member, t.lessonId))
      await c.member.client.rpc('save_lesson_document', {
        p_lesson_id: t.lessonId,
        p_version: version,
        p_document: { references: [{ id: source, title: 'Stolen', text: 'Stolen' }] },
      })
    }
    expect(await stored('lesson_sources', { id: t.sourceId })).toMatchObject({
      kind: 'note',
      content: { text: 'Note' },
    })
    expect(await stored('lesson_sources', { id: foreign })).toMatchObject({
      lesson_id: other.lessonId,
      content: { title: 'T', text: 'Body' },
    })
  })

  it('stores a transcript and captions, and refuses the ones it cannot take', async () => {
    const id = await draft()
    const vtt = 'WEBVTT\n\n00:00.000 --> 00:02.000\nHello'
    data(
      await save(c.member, id, {
        version: 1,
        activities: [
          { ...video, transcript: vtt, captions: [{ language: 'vi', text: '1\n00:00:01,000 --> 00:00:02,000\nChao' }] },
          { ...video, transcript: '0:05 Pasted text' },
        ],
      }),
    )
    const [first, second] = await parts(id)
    expect(first.transcript).toEqual([{ start: 0, text: 'Hello' }])
    expect(first.captions).toEqual([{ language: 'vi', text: [{ start: 1, text: 'Chao' }] }])
    expect(second.transcript).toEqual([{ start: 5, text: 'Pasted text' }])

    const track = (language: string, text = vtt) => ({ language, text })
    const refused = async (captions: ReturnType<typeof track>[], field: string) =>
      expect(await save(c.member, id, { version: 2, activities: [{ ...video, captions }] })).toMatchObject({
        success: false,
        error: 'invalid',
        issues: [{ field }],
      })
    await refused([track('fr-ca'), track('fr-CA')], 'activities.0.captions.1.language')
    await refused([track('en')], 'activities.0.captions.0.language')
    await refused([track('fr', 'no times')], 'activities.0.captions.0.text')
    // The lesson cannot take the language of a track it keeps, and can once the tracks are replaced.
    expect(await save(c.member, id, { version: 2, language: 'vi' })).toMatchObject({ error: 'invalid' })
    data(
      await save(c.member, id, {
        version: 2,
        language: 'vi',
        activities: [{ id: first.id, kind: 'video', captions: [track('en')] }],
      }),
    )
    expect((await parts(id))[0].captions).toMatchObject([{ language: 'en' }])
  })

  it('stores is_optional of an activity, false when the document names none', async () => {
    const id = await draft()
    const activity = crypto.randomUUID()
    const flag = async (version: number, extra: Record<string, unknown>) => {
      const p_document = { activities: [{ id: activity, kind: 'quiz', content: {}, ...extra }] }
      const args = { p_lesson_id: id, p_version: version, p_document }
      expect((await c.member.client.rpc('save_lesson_document', args)).error).toBeNull()
      return (await stored('lesson_activities', { id: activity }))!.is_optional
    }
    expect(await flag(1, { is_optional: true })).toBe(true)
    expect(await flag(2, {})).toBe(false)
    expect(await flag(3, { is_optional: true })).toBe(true)
  })

  it('refuses an activity id of another lesson, and an id whose kind changed', async () => {
    const [mine, yours] = [await draft(), await draft()]
    data(await save(c.member, mine, { version: 1, activities: [video] }))
    data(await save(c.member, yours, { version: 1, activities: [video] }))
    const [other] = await parts(yours)
    const [own] = await parts(mine)
    for (const activity of [
      { id: other.id, kind: 'video' as const },
      { id: own.id, kind: 'quiz' as const },
    ])
      expect(await save(c.member, mine, { version: 2, activities: [activity] })).toMatchObject({
        error: 'invalid',
        issues: [{ field: 'activities.0.id' }],
      })
  })

  it('takes a picture that the author sent, and no file of another member', async () => {
    const file = async (memberId: string) =>
      (
        await insert('files', {
          purpose: 'slide_image',
          filename: 'a.png',
          media_type: 'image/png',
          size_bytes: 10,
          status: 'verified',
          verified_at: new Date().toISOString(),
          created_by: memberId,
        })
      ).id as string
    const id = await draft()
    const withImage = (fileId: string) => [
      { kind: 'slides' as const, slides: [{ layout: 'image', image: { fileId, alt: 'A door' } }] },
    ]
    expect(await save(c.member, id, { version: 1, activities: withImage(await file(c.other.id)) })).toMatchObject({
      error: 'invalid',
      issues: [{ field: 'activities.0.slides.0.image.fileId' }],
    })
    const own = await file(c.member.id)
    data(await save(c.member, id, { version: 1, activities: withImage(own) }))
    const [deck] = await parts(id)
    expect(deck.slides[0].image).toEqual({ fileId: own, alt: 'A door' })
    // A slide that names no picture keeps it; null removes it.
    const { image, ...rest } = deck.slides[0]
    data(await save(c.member, id, { version: 2, activities: [{ id: deck.id, kind: 'slides', slides: [rest] }] }))
    expect((await parts(id))[0].slides[0]).toMatchObject({ id: rest.id, image })
    const cleared = { ...rest, layout: 'points', title: 'T', points: ['a'], image: null }
    data(await save(c.member, id, { version: 3, activities: [{ id: deck.id, kind: 'slides', slides: [cleared] }] }))
    expect((await parts(id))[0].slides[0]).not.toHaveProperty('image')
  })

  it('keeps a video file that the lesson holds, whoever added it', async () => {
    const id = await draft()
    // A file that an operator added has no member.
    const fileId = (
      await insert('files', {
        purpose: 'video',
        filename: 'a.mp4',
        media_type: 'video/mp4',
        size_bytes: 1,
        status: 'verified',
        verified_at: new Date().toISOString(),
      })
    ).id as string
    const activity = await insert('lesson_activities', {
      lesson_id: id,
      kind: 'video',
      position: 1,
      file_id: fileId,
      content: { source: 'upload' },
    })
    const kept = [{ id: activity.id as string, kind: 'video' as const, source: { file: fileId } }]
    expect(data(await save(c.member, id, { version: 1, activities: kept })).version).toBe(2)
    expect((await parts(id))[0].source).toEqual({ file: fileId })
    expect(await save(c.member, await draft(), { version: 1, activities: [kept[0]!] })).toMatchObject({
      error: 'invalid',
    })
  })

  it('refuses an older version, and a save while the author agent writes', async () => {
    const id = await draft()
    data(await save(c.member, id, { version: 1, title: 'One' }))
    expect(await save(c.member, id, { version: 1, title: 'Two' })).toMatchObject({
      error: 'conflict',
      issues: [{ field: 'version' }],
    })
    const gone = { ...slides, id: crypto.randomUUID() }
    expect(await save(c.member, id, { version: 1, activities: [gone] })).toMatchObject({
      error: 'conflict',
      issues: [{ field: 'version' }],
    })
    const conversation = await insert('agent_conversations', {
      member_id: c.member.id,
      agent_key: 'author',
      lesson_id: id,
    })
    const run = await insert('agent_runs', {
      conversation_id: conversation.id,
      member_id: c.member.id,
      agent_key: 'author',
      definition_hash: 'x',
      status: 'waiting',
    })
    expect(await save(c.member, id, { version: 2, title: 'Two' })).toMatchObject({
      error: 'conflict',
      issues: [{ field: 'id', message: expect.stringContaining('writing') }],
    })
    await update('agent_runs', { id: run.id }, { status: 'cancelled', finished_at: new Date().toISOString() })
    expect(data(await save(c.member, id, { version: 2, title: 'Two' })).version).toBe(3)
  })

  it('keeps a picture that nobody sent when its Slides is made anew, and frees the language of a removed Video', async () => {
    const id = await draft()
    const fileId = (
      await insert('files', {
        purpose: 'slide_image',
        filename: 'a.png',
        media_type: 'image/png',
        size_bytes: 1,
        status: 'verified',
        verified_at: new Date().toISOString(),
      })
    ).id as string
    const image = { file_id: fileId, alt: 'A door' }
    await insert('lesson_activities', {
      lesson_id: id,
      kind: 'slides',
      position: 1,
      content: { slides: [{ ...slides.slides[0]!, id: crypto.randomUUID(), image }] },
    })
    const [held] = await parts(id)
    const captioned = { ...video, captions: [{ language: 'vi', text: [{ start: 0, text: 'Chao' }] }] }
    data(await save(c.member, id, { version: 1, activities: [{ id: held.id, kind: 'slides' }, captioned] }))
    const again = { ...slides, slides: [{ ...slides.slides[0]!, image: { fileId, alt: 'A door' } }] }
    data(await save(c.member, id, { version: 2, language: 'vi', activities: [again] }))
    const after = await parts(id)
    expect(after).toHaveLength(1)
    expect(after[0].id).not.toBe(held.id)
    expect(after[0].slides[0].image).toEqual({ fileId, alt: 'A door' })
  })

  it.each([
    ['U+0000', 'a\u0000b'],
    ['a lone surrogate', 'a\ud83d'],
  ])('names %s as a fault of the input', async (_, text) => {
    const id = await draft()
    expect(await save(c.member, id, { version: 1, notes: [{ text }] })).toMatchObject({
      success: false,
      error: 'invalid',
    })
  })

  it('keeps the picture of a slide that moves to another activity', async () => {
    const id = await draft()
    const fileId = (
      await insert('files', {
        purpose: 'slide_image',
        filename: 'a.png',
        media_type: 'image/png',
        size_bytes: 1,
        status: 'verified',
        verified_at: new Date().toISOString(),
        created_by: c.member.id,
      })
    ).id
    const [slide] = slides.slides
    // A save takes one Slides; an older draft may hold two.
    const deck = (position: number, image?: object) =>
      insert('lesson_activities', {
        lesson_id: id,
        kind: 'slides',
        position,
        content: { slides: [{ ...slide!, id: crypto.randomUUID(), image }] },
      })
    await deck(1, { file_id: fileId, alt: 'A door' })
    await deck(2)
    const [from, to] = await parts(id)
    const moved = { ...slide!, id: from.slides[0].id }
    data(await save(c.member, id, { version: 1, activities: [{ id: to.id, kind: 'slides', slides: [moved] }] }))
    expect((await parts(id))[0].slides[0].image).toEqual({ fileId, alt: 'A door' })
  })

  it('saves and shows over the public address', async () => {
    const id = await draft()
    const { data: session } = await c.member.client.auth.getSession()
    const headers = { Authorization: `Bearer ${session.session!.access_token}`, 'Content-Type': 'application/json' }
    const context = { params: Promise.resolve({ id }) }
    const url = `http://onda.test/api/v1/lessons/${id}`
    const body = JSON.stringify(complete)
    const saved = await saveRoute(new Request(url, { method: 'PUT', headers, body }), context)
    expect([saved.status, await saved.json()]).toEqual([200, { success: true, data: { version: 2, unmet: [] } }])
    const shown = await showRoute(new Request(url, { headers }), context)
    expect((await shown.json()).data).toMatchObject({ id, version: 2, title: 'Ask' })
  })

  it('lets no other member call the database function on the draft', async () => {
    const id = await draft()
    for (const who of [c.other, c.admin, c.anon]) {
      const { error } = await who.client.rpc('save_lesson_document', {
        p_lesson_id: id,
        p_version: 1,
        p_document: { title: 'Stolen' },
      })
      expect(error?.code).toBe(who === c.anon ? '42501' : 'ON012')
    }
    expect(await stored('lessons', { id })).toMatchObject({ title: null, version: 1 })
  })
})

describe('sharing and deleting', () => {
  it('names what an incomplete draft lacks, then shares a complete one', async () => {
    const id = await draft()
    const lacking = data(await save(c.member, id, { version: 1, title: 'T', activities: [{ kind: 'video' }] }))
    expect(lacking.unmet).toEqual([
      { rule: 'lesson_goal', field: 'goal' },
      { rule: 'lesson_has_quiz', field: 'activities' },
      { rule: 'video_source', field: 'activities.0' },
    ])
    expect(await share(c.member, id)).toMatchObject({
      success: false,
      error: 'invalid',
      issues: lacking.unmet,
    })
    data(await save(c.member, id, { ...complete, version: 2 }))
    expect(await share(c.member, id)).toEqual({
      success: true,
      data: { status: 'waiting', path: `/lessons/${id}`, updated: false },
    })
    const mine = await draft(c.admin)
    data(await save(c.admin, mine, complete))
    expect(data(await share(c.admin, mine)).status).toBe('published')
  })

  it('refuses every change to a shared and a published lesson', async () => {
    for (const state of [{ shared: true }, { publishedBy: c.admin.id }]) {
      const t = await lessonTree({ authorId: c.member.id, ...state })
      const before = await stored('lessons', { id: t.lessonId })
      for (const r of [
        await save(c.member, t.lessonId, { version: 1, title: 'Late' }),
        await share(c.member, t.lessonId),
        await remove(c.member, t.lessonId),
      ])
        expect(r).toMatchObject({ success: false, error: 'conflict' })
      expect(await stored('lessons', { id: t.lessonId })).toEqual(before)
      expect(await save(c.other, t.lessonId, { version: 1 })).toEqual({ success: false, error: 'not_found' })
      expect(await remove(c.other, t.lessonId)).toEqual({ success: false, error: 'not_found' })
    }
  })

  it('deletes a draft of the author only', async () => {
    const id = await draft()
    expect(await remove(c.other, id)).toEqual({ success: false, error: 'not_found' })
    expect(await remove(c.member, id)).toEqual({ success: true, data: {} })
    expect(await read(c.member, id)).toEqual({ success: false, error: 'not_found' })
  })
})

describe('updating a lesson that left draft', () => {
  const start = (who: Caller, id: string) => startOwnUpdate(who.client, who.id, id, facts)
  const sent = async (who: Caller) => {
    const id = await draft(who)
    data(await save(who, id, complete))
    data(await share(who, id))
    return id
  }

  it('starts one update, returns it again, and refuses a draft and another member', async () => {
    const id = await sent(c.member)
    const update = data(await start(c.member, id))
    expect(update).toMatchObject({ status: 'draft', updates: id, edition: 1, title: 'Ask' })
    expect(data(await start(c.member, id)).id).toBe(update.id)
    expect(await start(c.other, id)).toEqual({ success: false, error: 'not_found' })
    expect(await start(c.member, await draft())).toMatchObject({ success: false, error: 'conflict' })
  })

  it('applies at once on a shared lesson', async () => {
    const id = await sent(c.member)
    const update = data(await start(c.member, id))
    data(await save(c.member, update.id, { version: update.version, title: 'Ask better' }))
    expect(data(await share(c.member, update.id))).toEqual({ status: 'waiting', path: `/lessons/${id}`, updated: true })
    expect(data(await read(c.member, id))).toMatchObject({ title: 'Ask better', edition: 2, updates: null })
  })

  it('waits for an admin on a published lesson of a member', async () => {
    const id = await sent(c.member)
    const version = (await stored('lessons', { id }))!.version as number
    await c.admin.client.rpc('approve_lesson', { p_lesson: id, p_version: version })
    const update = data(await start(c.member, id))
    expect(data(await share(c.member, update.id))).toEqual({
      status: 'waiting',
      path: `/lessons/${id}`,
      updated: false,
    })
    expect(data(await read(c.member, update.id)).status).toBe('waiting')
    expect(await stored('lessons', { id })).toMatchObject({ edition: 1 })
  })

  it('applies at once for an admin', async () => {
    const id = await sent(c.admin)
    const update = data(await start(c.admin, id))
    expect(data(await share(c.admin, update.id))).toEqual({
      status: 'published',
      path: `/lessons/${id}`,
      updated: true,
    })
    expect(await stored('lessons', { id })).toMatchObject({ edition: 2 })
  })

  it('answers over the public API with the update as a lesson document', async () => {
    const id = await sent(c.member)
    const { data: session } = await c.member.client.auth.getSession()
    const request = new Request(`http://onda.test/api/v1/lessons/${id}/update`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.session!.access_token}`, 'Content-Type': 'application/json' },
      body: '{}',
    })
    const response = await updateRoute(request, { params: Promise.resolve({ id }) })
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ success: true, data: { updates: id, status: 'draft' } })
  })
})

describe('listing', () => {
  it('gives the four states, the note of a declined one, and pages by cursor', async () => {
    const author = c.removed
    await update('members', { id: author.id }, { is_deleted: false })
    const rows = Array.from({ length: 101 }, (_, i) => ({
      title: `L${i}`,
      goal: 'G',
      content_language: 'en',
      created_by: author.id,
    }))
    const { error } = await service.from('lessons').insert(rows)
    expect(error).toBeNull()
    const waiting = await lessonTree({ authorId: author.id, shared: true })
    const declined = await lessonTree({ authorId: author.id, shared: true })
    await update(
      'lessons',
      { id: declined.lessonId },
      { declined_at: new Date().toISOString(), declined_by: c.admin.id, decline_note: 'Not yet' },
    )
    await lessonTree({ authorId: author.id, publishedBy: c.admin.id })

    const list = async (query: string) =>
      data(
        await pageMyLessons(author.client, author.id, data(parseListQuery(new Request(`http://onda.test/?${query}`)))),
      )
    const first = await list('')
    expect(first.items).toHaveLength(100)
    const second = await list(`cursor=${first.next}`)
    expect(second.next).toBeNull()
    const all = [...first.items, ...second.items]
    expect(new Set(all.map((l) => l.id)).size).toBe(104)
    expect(new Set(all.map((l) => l.status))).toEqual(new Set(['draft', 'waiting', 'declined', 'published']))
    expect(all.find((l) => l.id === declined.lessonId)).toMatchObject({ status: 'declined', note: 'Not yet' })
    expect(all.find((l) => l.id === waiting.lessonId)).toMatchObject({ status: 'waiting', note: null })
    expect((await list('search=L100')).items.map((l) => l.title)).toEqual(['L100'])
    expect(parseListQuery(new Request('http://onda.test/?cursor=nope'))).toMatchObject({ error: 'invalid' })
  })
})

describe('an optional activity in the document', () => {
  it('is returned, kept when left out, and one activity must stay required', async () => {
    const id = await draft()
    data(await save(c.member, id, { ...complete, activities: [{ ...video, optional: true }, quiz] }))
    const [first, second] = await parts(id)
    expect([first.optional, second.optional]).toEqual([true, false])

    const kept = [
      { id: first.id, kind: 'video' as const },
      { id: second.id, kind: 'quiz' as const, optional: true },
    ]
    const saved = data(await save(c.member, id, { version: 2, activities: kept }))
    expect(saved.unmet).toEqual([{ rule: 'lesson_has_required', field: 'activities' }])
    expect((await parts(id)).map((a) => a.optional)).toEqual([true, true])
    expect(await share(c.member, id)).toMatchObject({ success: false, error: 'invalid' })
  })
})
