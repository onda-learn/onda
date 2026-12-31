import { describe, expect, it } from 'vitest'
import {
  prepareDocument,
  saveLessonSchema,
  type CurrentLesson,
  type LessonSave,
} from '@/server/lessons/lesson-document'
import { acceptedVideoUrls, rejectedVideoUrls } from './video-url-cases'

const empty: CurrentLesson = { content_language: 'en', activities: [], notes: [], references: [] }
const prepare = (save: Omit<LessonSave, 'version'>, current = empty) =>
  prepareDocument(saveLessonSchema.parse({ version: 1, ...save }), current)
const issuesOf = (save: Omit<LessonSave, 'version'>, current = empty) => {
  const result = prepare(save, current)
  return result.ok ? [] : result.issues
}
const choice = (correct: boolean, explanation = 'Why') => ({ text: 'A', explanation, correct })
const quiz = (choices: ReturnType<typeof choice>[]) => ({
  activities: [{ kind: 'quiz' as const, questions: [{ prompt: 'Which?', choices }] }],
})
const long = (n: number) => 'a'.repeat(n)

describe('the limits of a save', () => {
  const fieldsOf = (save: object) => {
    const parsed = saveLessonSchema.safeParse({ version: 1, ...save })
    return parsed.success ? [] : parsed.error.issues.map((i) => i.path.join('.'))
  }

  it('names each field that is past its limit', () => {
    const choices = [{ text: long(301), explanation: long(601) }]
    expect(
      fieldsOf({
        title: long(121),
        goal: long(501),
        activities: [
          { kind: 'video', title: long(81), description: long(201) },
          { kind: 'quiz', questionsShown: 21 },
          { kind: 'quiz', questions: [{ prompt: long(501), choices }] },
        ],
        flashcards: [{ front: long(201), back: long(501) }],
        notes: [{ text: long(6001) }],
        references: [
          { title: long(121), text: long(30_001) },
          { title: ' ', text: ' ' },
        ],
      }),
    ).toEqual([
      'title',
      'goal',
      'activities.0.title',
      'activities.0.description',
      'activities.1.questionsShown',
      'activities.2.questions.0.prompt',
      'activities.2.questions.0.choices.0.text',
      'activities.2.questions.0.choices.0.explanation',
      'flashcards.0.front',
      'flashcards.0.back',
      'notes.0.text',
      'references.0.title',
      'references.0.text',
      'references.1.title',
      'references.1.text',
    ])
  })

  it('names a list that holds too much', () => {
    const five = Array.from({ length: 5 }, () => ({ text: 'a' }))
    expect(
      fieldsOf({
        activities: [{ kind: 'quiz', questions: [{ prompt: 'p', choices: five }] }],
        flashcards: Array.from({ length: 11 }, () => ({ front: 'f', back: 'b' })),
        notes: Array.from({ length: 4 }, () => ({ text: 'n' })),
        references: Array.from({ length: 6 }, () => ({ title: 't', text: 'b' })),
      }),
    ).toEqual(['activities.0.questions.0.choices', 'flashcards', 'notes', 'references'])
  })

  it('refuses a slide past its limits and names the field', () => {
    const slides = (slide: Record<string, unknown>) => ({ activities: [{ kind: 'slides' as const, slides: [slide] }] })
    expect(issuesOf(slides({ layout: 'points', title: long(81), points: ['a'] }))[0]?.field).toBe(
      'activities.0.slides.0.title',
    )
    expect(issuesOf(slides({ layout: 'points', title: 'T', points: ['a'], extra: 1 }))[0]?.field).toBe(
      'activities.0.slides.0.extra',
    )
    const eleven = Array.from({ length: 11 }, () => ({ layout: 'points', title: 'T', points: ['a'] }))
    expect(issuesOf({ activities: [{ kind: 'slides', slides: eleven }] })[0]?.field).toBe('activities.0.slides')
  })

  it('refuses a transcript larger than the stored cap', () => {
    const transcript = [{ start: 0, text: long(256 * 1024) }]
    expect(issuesOf({ activities: [{ kind: 'video', transcript }] })[0]?.field).toBe('activities.0.transcript')
  })
})

describe('a transcript past its raw cap', () => {
  const issueOf = (transcript: unknown) =>
    saveLessonSchema.safeParse({ version: 1, activities: [{ kind: 'video', transcript }] }).error?.issues[0]

  it('refuses a long string and a long list and says why', () => {
    expect(issueOf(long(1_000_001))?.message).toBe('The text is longer than 1,000,000 characters')
    const passages = Array.from({ length: 20_001 }, (_, start) => ({ start, text: 'a' }))
    expect(issueOf(passages)?.message).toBe('The list holds more than 20,000 passages')
  })
})

describe('the title and the goal', () => {
  it('are cleared by null and refused when empty', () => {
    const result = prepare({ title: null, goal: null })
    expect(result.ok && result.document).toEqual({ title: null, goal: null })
    expect(saveLessonSchema.safeParse({ version: 1, title: '', goal: '' }).error?.issues).toHaveLength(2)
  })
})

describe('the one Slides and the one Quiz of a lesson', () => {
  const message = 'A lesson takes one Slides and one Quiz. Put the slides or the questions in the one that it has.'
  const held = (kind: string) => ({
    id: crypto.randomUUID(),
    kind,
    title: null,
    description: null,
    is_optional: false,
    content: {},
    file_id: null,
    transcript: null,
    captions: [],
    questions: [],
  })

  it.each(['slides', 'quiz'] as const)('refuses a new %s beside another', (kind) => {
    const one = held(kind)
    const current = { ...empty, activities: [one] }
    const added = { kind, ...(kind === 'slides' ? { slides: [{ layout: 'title', title: 'T' }] } : {}) }
    expect(issuesOf({ activities: [{ id: one.id, kind }, added] }, current)).toEqual([
      { field: 'activities.1.kind', message },
    ])
  })

  it('keeps the ones that an older draft holds, and takes several videos', () => {
    const activities = [held('quiz'), held('quiz')]
    const save = [...activities.map(({ id }) => ({ id, kind: 'quiz' as const })), { kind: 'video' as const }]
    expect(issuesOf({ activities: [...save, { kind: 'video' }] }, { ...empty, activities })).toEqual([])
  })
})

describe('the source of a Video', () => {
  const source = (link: string) => ({ activities: [{ kind: 'video' as const, source: { link } }] })

  it.each(acceptedVideoUrls)('stores $url', ({ url, provider }) => {
    const result = prepare(source(url))
    expect(result.ok && result.document.activities).toMatchObject([{ content: { source: 'link', url, provider } }])
  })

  it.each(rejectedVideoUrls)('refuses $url', ({ url }) => {
    expect(issuesOf(source(url))[0]?.field).toBe('activities.0.source.link')
  })

  it('takes a file that the lesson does not hold, and names it for the owner check', () => {
    const file = crypto.randomUUID()
    const result = prepare({ activities: [{ kind: 'video', source: { file } }] })
    expect(result).toMatchObject({ ok: true, videos: [{ id: file, field: 'activities.0.source.file' }] })
  })
})

describe('a question that breaks a publication rule', () => {
  it.each([
    ['question_one_correct', [choice(false), choice(false)]],
    ['question_one_correct', [choice(true), choice(true)]],
    ['question_two_choices', [choice(true)]],
    ['question_choice_explanations', [choice(true), choice(false, '  ')]],
  ])('is refused as %s', (rule, choices) => {
    expect(issuesOf(quiz(choices))).toEqual([expect.objectContaining({ field: 'activities.0.questions.0', rule })])
  })
})

describe('ids', () => {
  it('refuses an id that the lesson does not hold', () => {
    const id = crypto.randomUUID()
    expect(issuesOf({ activities: [{ id, kind: 'video' }] })[0]?.field).toBe('activities.0.id')
    expect(issuesOf({ notes: [{ id, text: 'n' }] })[0]?.field).toBe('notes.0.id')
    expect(issuesOf({ references: [{ id, title: 't', text: 'b' }] })[0]?.field).toBe('references.0.id')
  })
})

describe('the text of a transcript', () => {
  const video = (text: { start: number; text: string }[]) => ({
    activities: [{ kind: 'video' as const, source: null, transcript: text }],
  })

  it('refuses a blank passage', () => {
    const parsed = saveLessonSchema.safeParse({ version: 1, ...video([{ start: 0, text: '  ' }]) })
    expect(parsed.success).toBe(false)
  })

  // The database measures its own text of the JSON, which has a space after each colon and comma.
  it('names the transcript that only the database would find too large', () => {
    const passages = Array.from({ length: 4700 }, (_, start) => ({ start, text: 'a'.repeat(28) }))
    expect(Buffer.byteLength(JSON.stringify(passages))).toBeLessThan(256 * 1024)
    expect(issuesOf(video(passages))).toEqual([
      { field: 'activities.0.transcript', message: 'The text is larger than 256 KiB' },
    ])
  })
})

describe('an optional activity', () => {
  const video = { kind: 'video' as const }
  const held = {
    id: crypto.randomUUID(),
    kind: 'video',
    title: null,
    description: null,
    is_optional: true,
    content: { source: 'upload' },
    file_id: null,
    transcript: null,
    captions: [],
    questions: [],
  }
  const optionalOf = (save: Omit<LessonSave, 'version'>, current = empty) => {
    const result = prepare(save, current)
    return result.ok && (result.document.activities as { is_optional: boolean }[]).map((a) => a.is_optional)
  }

  it('is required unless the save says otherwise', () => {
    expect(optionalOf({ activities: [video, { ...video, optional: true }] })).toEqual([false, true])
  })

  it('keeps what it holds when the save leaves `optional` out', () => {
    const current = { ...empty, activities: [held] }
    expect(optionalOf({ activities: [{ ...video, id: held.id }] }, current)).toEqual([true])
    expect(optionalOf({ activities: [{ ...video, id: held.id, optional: false }] }, current)).toEqual([false])
  })
})
