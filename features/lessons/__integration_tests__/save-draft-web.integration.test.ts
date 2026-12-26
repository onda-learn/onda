import { describe, expect, it } from 'vitest'
import { saveMemberDraft } from '@/features/lessons/services/save-draft-web'
import type { DraftParts } from '@/server/lessons/save-draft'
import { checkSlideImages } from '@/server/privileged/slide-images'
import { draftLesson, insert, newCaller, newFile, service, share, stored, type Caller } from '@/tests/support/onda-db'

// The author's own save from the draft screen: the member client carries RLS, and the image check reads files with the service client.
const save = (who: Caller, lessonId: string, version: number, parts: DraftParts) =>
  saveMemberDraft(who.client as never, lessonId, version, parts, (content) => checkSlideImages(service, content))
const blankDraft = (who: Caller) => draftLesson({ created_by: who.id, title: null, goal: null })
const slidesOf = async (lessonId: string) =>
  (await service.from('lesson_activities').select('content').eq('lesson_id', lessonId).eq('kind', 'slides')).data?.[0]
    ?.content.slides as { id: string; title?: string; image?: unknown }[]
const question = (prompt: string, correctIndex = 0) => ({
  prompt,
  choices: [
    { text: 'A', explanation: 'Why A' },
    { text: 'B', explanation: 'Why B' },
  ],
  correctIndex,
})

describe('saveMemberDraft (E11-REQ-30 to 33)', () => {
  it('saves what the author changed and returns the next version', async () => {
    const who = await newCaller()
    const id = await blankDraft(who)
    expect(
      await save(who, id, 1, {
        basics: { title: 'T', goal: 'G' },
        slides: [{ layout: 'title', title: 'One' }],
        questions: [question('Q1', 1)],
      }),
    ).toEqual({ success: true, data: { version: 2 } })
    expect(await stored('lessons', { id })).toMatchObject({ title: 'T', goal: 'G', version: 2 })
    const [q] = (await service.from('quiz_questions').select('id, content').eq('lesson_id', id)).data!
    const key = (await service.from('quiz_question_keys').select('key').eq('question_id', q!.id).single()).data!.key
    expect(key.correct_choice_id).toBe(q!.content.choices[1].id)
  })

  it('adds, moves and deletes slides, and keeps the ids of the others (E11-REQ-31)', async () => {
    const who = await newCaller()
    const id = await blankDraft(who)
    const [a, b, c] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()]
    const slide = (sid: string, title: string) => ({ id: sid, layout: 'title', title })
    await save(who, id, 1, { slides: [slide(a, 'A'), slide(b, 'B'), slide(c, 'C')] })
    // Move C to the front, delete B, add D.
    expect(
      await save(who, id, 2, { slides: [slide(c, 'C'), slide(a, 'A'), { layout: 'title', title: 'D' }] }),
    ).toMatchObject({ success: true, data: { version: 3 } })
    const after = await slidesOf(id)
    expect(after.map((s) => s.title)).toEqual(['C', 'A', 'D'])
    expect(after.slice(0, 2).map((s) => s.id)).toEqual([c, a])
    // Questions: the same, with their ids.
    await save(who, id, 3, {
      questions: [
        { ...question('Q1'), id: crypto.randomUUID() },
        { ...question('Q2'), id: crypto.randomUUID() },
      ],
    })
    const ids = (
      await service.from('quiz_questions').select('id, position').eq('lesson_id', id).order('position')
    ).data!.map((r) => r.id as string)
    const [first, second] = ids
    await save(who, id, 4, {
      questions: [
        { ...question('Q2'), id: second },
        { ...question('Q3'), id: crypto.randomUUID() },
      ],
    })
    const now = (await service.from('quiz_questions').select('id, content').eq('lesson_id', id).order('position')).data!
    expect(now.map((r) => r.content.prompt)).toEqual(['Q2', 'Q3'])
    expect(now[0]!.id).toBe(second)
    expect(now.map((r) => r.id)).not.toContain(first)
  })

  it('refuses a stale version with conflict and a text past a limit with invalid, and saves nothing', async () => {
    const who = await newCaller()
    const id = await blankDraft(who)
    expect(await save(who, id, 1, { basics: { title: 'First' } })).toMatchObject({ success: true })
    // A second tab that read version 1.
    expect(await save(who, id, 1, { basics: { title: 'Second' } })).toEqual({ success: false, error: 'conflict' })
    expect(await stored('lessons', { id })).toMatchObject({ title: 'First', version: 2 })
    for (const parts of [
      { basics: { title: 'x'.repeat(121) } },
      { basics: { goal: 'x'.repeat(501) } },
      { slides: [{ layout: 'title', title: 'x'.repeat(81) }] },
      { slides: Array.from({ length: 11 }, (_, i) => ({ layout: 'title', title: `S${i}` })) },
      { slides: [{ layout: 'points', title: 'T', points: Array.from({ length: 6 }, () => 'p') }] },
      {
        questions: [{ ...question('Q'), choices: Array.from({ length: 5 }, () => ({ text: 'c', explanation: 'e' })) }],
      },
      { questions: [{ ...question('Q'), choices: [{ text: 'c', explanation: 'e' }] }] },
    ] satisfies DraftParts[]) {
      expect(await save(who, id, 2, parts)).toMatchObject({ success: false, error: 'invalid' })
    }
    expect(await stored('lessons', { id })).toMatchObject({ title: 'First', version: 2 })
  })

  it('finds no draft of another member and no shared lesson', async () => {
    const who = await newCaller()
    const other = await newCaller()
    const id = await blankDraft(who)
    expect(await save(other, id, 1, { basics: { title: 'x' } })).toEqual({ success: false, error: 'not_found' })
    const shared = await draftLesson({ created_by: who.id })
    await share(shared)
    expect(await save(who, shared, 1, { basics: { title: 'x' } })).toEqual({ success: false, error: 'not_found' })
  })

  // E11-REQ-66
  it('refuses a slide that names a video, a missing file or an image that is not verified, and takes a verified one', async () => {
    const who = await newCaller()
    const id = await blankDraft(who)
    const named = (file_id: string) => ({ slides: [{ layout: 'image', title: 'T', image: { file_id, alt: 'Alt' } }] })
    const pending = (
      await insert('files', { purpose: 'slide_image', filename: 'a.png', media_type: 'image/png', size_bytes: 10 })
    ).id as string
    for (const file of [await newFile('video'), crypto.randomUUID(), pending])
      expect(await save(who, id, 1, named(file))).toMatchObject({ success: false, error: 'invalid' })
    const good = (
      await insert('files', {
        purpose: 'slide_image',
        filename: 'a.png',
        media_type: 'image/png',
        size_bytes: 10,
        status: 'verified',
        verified_at: new Date().toISOString(),
        created_by: who.id,
      })
    ).id as string
    expect(await save(who, id, 1, named(good))).toEqual({ success: true, data: { version: 2 } })
    expect((await slidesOf(id))[0]).toMatchObject({ image: { file_id: good, alt: 'Alt' } })
    // Removing it: the slide of another layout keeps no picture.
    const kept = (await slidesOf(id))[0]!.id
    expect(
      await save(who, id, 2, { slides: [{ id: kept, layout: 'title', title: 'No picture', image: null }] }),
    ).toMatchObject({ success: true })
    expect((await slidesOf(id))[0]!.image).toBeUndefined()
  })
})
