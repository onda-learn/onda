import { describe, expect, it } from 'vitest'
import type { Db } from '../../agents/member-sql.ts'
import { prepareDraft, saveDraft, type DraftParts, type QuestionInput } from '../save-draft.ts'

const id = () => crypto.randomUUID()
const question = (extra: Partial<QuestionInput> = {}): QuestionInput => ({
  prompt: 'Which comes first?',
  choices: [
    { text: 'The cause', explanation: 'Yes: say why first.' },
    { text: 'The request', explanation: 'Not yet.' },
  ],
  correctIndex: 0,
  ...extra,
})

describe('prepareDraft slides', () => {
  it('gives a new slide an id and keeps the id of an existing one', () => {
    const kept = id()
    const done = prepareDraft(
      {
        slides: [
          { id: kept, layout: 'title', title: 'A' },
          { layout: 'title', title: 'B' },
        ],
      },
      [],
    )
    expect(done).toMatchObject({ ok: true })
    const slides = (done as { ok: true; args: { slides: { slides: { id: string }[] } } }).args.slides.slides
    expect(slides[0]!.id).toBe(kept)
    expect(slides[1]!.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(slides[1]!.id).not.toBe(kept)
  })

  it('keeps the image of a kept slide when the new slide omits it', () => {
    const kept = id()
    const image = { file_id: id(), alt: 'A picture' }
    const done = prepareDraft({ slides: [{ id: kept, layout: 'points', title: 'T', points: ['x'] }] }, [
      { id: kept, layout: 'points', title: 'Old', points: ['y'], image },
    ])
    expect(done).toMatchObject({ ok: true, args: { slides: { slides: [{ id: kept, title: 'T', image }] } } })
  })

  it('drops the image of a slide that names `image: null`, and takes a new one when given', () => {
    const kept = id()
    const image = { file_id: id(), alt: 'A picture' }
    const current = [{ id: kept, layout: 'points' as const, title: 'Old', points: ['y'], image }]
    const slide = { id: kept, layout: 'points', title: 'T', points: ['x'] }
    const removed = prepareDraft({ slides: [{ ...slide, image: null }] }, current)
    expect(removed).toMatchObject({ ok: true })
    expect(JSON.stringify((removed as { ok: true; args: { slides: unknown } }).args.slides)).not.toContain('image')
    const other = { file_id: id(), alt: 'New' }
    expect(prepareDraft({ slides: [{ ...slide, image: other }] }, current)).toMatchObject({
      ok: true,
      args: { slides: { slides: [{ image: other }] } },
    })
  })

  it('refuses an image slide that has no image', () => {
    expect(prepareDraft({ slides: [{ layout: 'image', title: 'T', image: null }] }, [])).toMatchObject({ ok: false })
  })

  it('refuses slides that fail the schema and names the rule', () => {
    const done = prepareDraft({ slides: [{ layout: 'points', title: 'T', points: [] }] }, [])
    expect(done).toMatchObject({ ok: false })
    expect((done as { ok: false; issues: string[] }).issues.join(' ')).toContain('points')
  })

  it('refuses more than 10 slides', () => {
    const slides = Array.from({ length: 11 }, (_, i) => ({ layout: 'title', title: `S${i}` }))
    expect(prepareDraft({ slides }, [])).toMatchObject({ ok: false })
  })
})

describe('prepareDraft questions', () => {
  it('builds the question and its key: one correct choice, an explanation for every choice', () => {
    const done = prepareDraft({ questions: [question({ correctIndex: 1 })] }, [])
    expect(done.ok).toBe(true)
    const [q] = (
      done as {
        ok: true
        args: {
          questions: {
            id: string
            content: { choices: { id: string; text: string }[] }
            key: { correct_choice_id: string; explanations: Record<string, string> }
          }[]
        }
      }
    ).args.questions
    expect(q!.key.correct_choice_id).toBe(q!.content.choices[1]!.id)
    expect(Object.keys(q!.key.explanations).sort()).toEqual(q!.content.choices.map((c) => c.id).sort())
    expect(q!.key.explanations[q!.content.choices[0]!.id]).toBe('Yes: say why first.')
  })

  it.each([
    ['one choice', question({ choices: [{ text: 'Only', explanation: 'x' }] })],
    ['five choices', question({ choices: Array.from({ length: 5 }, (_, i) => ({ text: `C${i}`, explanation: 'x' })) })],
    ['a correct index outside the choices', question({ correctIndex: 2 })],
    [
      'a blank explanation',
      question({
        choices: [
          { text: 'A', explanation: ' ' },
          { text: 'B', explanation: 'x' },
        ],
      }),
    ],
    ['a blank prompt', question({ prompt: ' ' })],
  ])('refuses %s', (_, q) => {
    expect(prepareDraft({ questions: [q] }, [])).toMatchObject({ ok: false })
  })
})

describe('prepareDraft basics', () => {
  it('passes only the fields it is given and refuses a blank title or a long goal', () => {
    expect(prepareDraft({ basics: { title: 'T' } }, [])).toMatchObject({ ok: true, args: { basics: { title: 'T' } } })
    expect(prepareDraft({ basics: { title: ' ' } }, [])).toMatchObject({ ok: false })
    expect(prepareDraft({ basics: { goal: 'x'.repeat(501) } }, [])).toMatchObject({ ok: false })
  })
})

describe('prepareDraft flashcards', () => {
  const card = { front: 'Front', back: 'Back' }

  it('takes none or 10, trims them and gives each an id', () => {
    expect(prepareDraft({ flashcards: [] }, [])).toMatchObject({ ok: true, args: { flashcards: [] } })
    const done = prepareDraft({ flashcards: Array.from({ length: 10 }, () => ({ front: ' F ', back: ' B ' })) }, [])
    expect(done).toMatchObject({ ok: true })
    const cards = (done as { ok: true; args: { flashcards: { id: string }[] } }).args.flashcards
    expect(cards).toHaveLength(10)
    expect(cards[0]).toMatchObject({ front: 'F', back: 'B' })
    expect(new Set(cards.map((c) => c.id)).size).toBe(10)
  })

  it.each([
    ['11 cards', Array.from({ length: 11 }, () => card)],
    ['an empty front', [{ ...card, front: ' ' }]],
    ['a 201-character front', [{ ...card, front: 'x'.repeat(201) }]],
    ['a 501-character back', [{ ...card, back: 'x'.repeat(501) }]],
  ])('refuses %s', (_, flashcards) => {
    expect(prepareDraft({ flashcards }, [])).toMatchObject({ ok: false })
  })
})

describe('prepareDraft notes', () => {
  it('gives an added note an id and lists a removed one', () => {
    const gone = id()
    expect(prepareDraft({ notes: { add: ' My words ', remove: gone } }, [])).toMatchObject({
      ok: true,
      args: { notes: { add: [{ id: expect.any(String), text: 'My words' }], remove: [gone] } },
    })
  })

  it.each<[string, NonNullable<DraftParts['notes']>]>([
    ['an empty note', { add: ' ' }],
    ['a 6001-character note', { add: 'x'.repeat(6001) }],
    ['a remove that is not a uuid', { remove: 'first' }],
  ])('refuses %s', (_, notes) => {
    expect(prepareDraft({ notes }, [])).toMatchObject({ ok: false })
  })
})

describe('prepareDraft questions shown', () => {
  it.each([1, 20])('takes %i for the quiz', (questions_shown) => {
    expect(prepareDraft({ labels: { quiz: { questions_shown } } }, [])).toMatchObject({
      ok: true,
      args: { labels: { quiz: { questions_shown } } },
    })
  })

  it.each([0, 21, 1.5])('refuses %d', (questions_shown) => {
    expect(prepareDraft({ labels: { quiz: { questions_shown } } }, [])).toMatchObject({ ok: false })
  })

  it('refuses it on the slides', () => {
    expect(prepareDraft({ labels: { slides: { questions_shown: 1 } as never } }, [])).toMatchObject({ ok: false })
  })
})

describe('prepareDraft optional parts', () => {
  it.each(['slides', 'quiz'] as const)('takes `optional` for the %s', (kind) => {
    const labels = { [kind]: { optional: true } }
    expect(prepareDraft({ labels }, [])).toMatchObject({ ok: true, args: { labels } })
    expect(prepareDraft({ labels: { [kind]: { optional: null } } as never }, [])).toMatchObject({ ok: false })
  })
})

describe('saveDraft questions shown', () => {
  it('refuses it when the draft has no quiz', async () => {
    // The only query before the save asks which parts the draft has: none.
    const db = <T>(fn: (tx: Db) => Promise<T>) => fn((() => Promise.resolve([])) as unknown as Db)
    expect(await saveDraft(db, id(), 1, { labels: { quiz: { questions_shown: 2 } } })).toEqual({
      success: false,
      error: 'invalid',
      issues: ['labels.quiz: the draft has no quiz yet'],
    })
  })
})
