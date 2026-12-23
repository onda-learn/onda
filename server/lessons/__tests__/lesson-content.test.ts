import { describe, expect, it } from 'vitest'
import {
  quizContentSchema,
  singleChoiceKeySchema,
  singleChoiceQuestionSchema,
  slidesContentSchema,
  videoContentSchema,
} from '../lesson-content.ts'

const a = crypto.randomUUID()
const b = crypto.randomUUID()

describe('videoContentSchema', () => {
  it('accepts a link with url and provider', () => {
    expect(
      videoContentSchema.safeParse({ source: 'link', url: 'https://youtu.be/dQw4w9WgXcQ', provider: 'youtube' })
        .success,
    ).toBe(true)
  })
  it('accepts an upload with no link fields', () => {
    expect(videoContentSchema.safeParse({ source: 'upload' }).success).toBe(true)
  })
  it.each([
    ['a link with no url', { source: 'link', provider: 'youtube' }],
    ['a link with an unknown provider', { source: 'link', url: 'https://youtu.be/x', provider: 'tiktok' }],
    ['an upload that carries a url', { source: 'upload', url: 'https://youtu.be/x', provider: 'youtube' }],
    ['an unknown source', { source: 'paste' }],
  ])('rejects %s', (_, content) => {
    expect(videoContentSchema.safeParse(content).success).toBe(false)
  })
})

describe('quizContentSchema', () => {
  it('accepts an empty object only', () => {
    expect(quizContentSchema.safeParse({}).success).toBe(true)
    expect(quizContentSchema.safeParse({ title: 'x' }).success).toBe(false)
  })
})

describe('singleChoiceQuestionSchema', () => {
  it('accepts a prompt with choices', () => {
    expect(
      singleChoiceQuestionSchema.safeParse({
        prompt: 'Which?',
        choices: [
          { id: a, text: 'One' },
          { id: b, text: 'Two' },
        ],
      }).success,
    ).toBe(true)
  })
  it.each([
    ['a blank prompt', { prompt: ' ', choices: [{ id: a, text: 'One' }] }],
    ['a choice with no text', { prompt: 'Q', choices: [{ id: a, text: '' }] }],
    ['a choice id that is not a uuid', { prompt: 'Q', choices: [{ id: 'one', text: 'One' }] }],
    [
      'a repeated choice id',
      {
        prompt: 'Q',
        choices: [
          { id: a, text: 'One' },
          { id: a, text: 'Two' },
        ],
      },
    ],
    ['no choices field', { prompt: 'Q' }],
  ])('rejects %s', (_, content) => {
    expect(singleChoiceQuestionSchema.safeParse(content).success).toBe(false)
  })
})

describe('singleChoiceKeySchema', () => {
  it('accepts a correct id and explanations by choice id', () => {
    expect(
      singleChoiceKeySchema.safeParse({ correct_choice_id: a, explanations: { [a]: 'Yes', [b]: 'No' } }).success,
    ).toBe(true)
  })
  it.each([
    ['no correct id', { explanations: { [a]: 'Yes' } }],
    ['a correct id that is not a uuid', { correct_choice_id: 'a', explanations: {} }],
    ['an explanation that is not text', { correct_choice_id: a, explanations: { [a]: 3 } }],
  ])('rejects %s', (_, key) => {
    expect(singleChoiceKeySchema.safeParse(key).success).toBe(false)
  })
})

describe('slidesContentSchema', () => {
  const id = () => crypto.randomUUID()
  const text = (n: number) => 'x'.repeat(n)
  const sample = {
    title: { id: id(), layout: 'title', title: 'Hello', subtitle: 'Sub' },
    points: { id: id(), layout: 'points', title: 'Points', points: ['One', 'Two'] },
    image: { id: id(), layout: 'image', caption: 'Cap', image: { file_id: id(), alt: 'A chart' } },
    quote: { id: id(), layout: 'quote', quote: 'Ask first.', attribution: 'Lan' },
    comparison: {
      id: id(),
      layout: 'comparison',
      left: { label: 'Closed', points: ['Yes or no'] },
      right: { label: 'Open', points: ['A story'] },
    },
    steps: { id: id(), layout: 'steps', title: 'Steps', steps: ['One', 'Two'] },
  }
  const ok = (slides: unknown[]) => slidesContentSchema.safeParse({ slides }).success

  it('accepts each of the six layouts', () => {
    for (const slide of Object.values(sample)) expect(ok([slide])).toBe(true)
  })
  it('accepts 10 slides and refuses 11 or none', () => {
    const many = (n: number) => Array.from({ length: n }, () => ({ ...sample.title, id: id() }))
    expect(ok(many(10))).toBe(true)
    expect(ok(many(11))).toBe(false)
    expect(ok([])).toBe(false)
  })
  it('accepts an optional image on any layout', () => {
    expect(ok([{ ...sample.points, image: { file_id: id(), alt: 'A photo' } }])).toBe(true)
  })
  it.each([
    ['an unknown layout', { ...sample.title, layout: 'gallery' }],
    ['a points slide with 6 points', { ...sample.points, points: ['1', '2', '3', '4', '5', '6'] }],
    ['a points slide with no point', { ...sample.points, points: [] }],
    ['a steps slide with one step', { ...sample.steps, steps: ['One'] }],
    ['a field of another layout', { ...sample.title, points: ['One'] }],
    ['a title slide with no title', { id: id(), layout: 'title' }],
    ['a title longer than 80 characters', { ...sample.title, title: text(81) }],
    ['a point longer than 140 characters', { ...sample.points, points: [text(141)] }],
    ['a quote longer than 280 characters', { ...sample.quote, quote: text(281) }],
    ['a blank point', { ...sample.points, points: [' '] }],
    [
      'a comparison side with 5 points',
      { ...sample.comparison, left: { label: 'L', points: ['1', '2', '3', '4', '5'] } },
    ],
    [
      'a comparison label longer than 40 characters',
      { ...sample.comparison, right: { label: text(41), points: ['1'] } },
    ],
    ['an image slide with no image', { id: id(), layout: 'image', caption: 'Cap' }],
    ['an image with no alt text', { ...sample.image, image: { file_id: id(), alt: '' } }],
    ['an image alt longer than 200 characters', { ...sample.image, image: { file_id: id(), alt: text(201) } }],
    ['an image file id that is not a uuid', { ...sample.image, image: { file_id: 'file', alt: 'x' } }],
    ['a slide id that is not a uuid', { ...sample.title, id: 'one' }],
  ])('refuses %s', (_, slide) => {
    expect(ok([slide])).toBe(false)
  })
  it('refuses a repeated slide id and a field beside slides', () => {
    expect(ok([sample.title, sample.title])).toBe(false)
    expect(slidesContentSchema.safeParse({ slides: [sample.title], extra: 1 }).success).toBe(false)
  })
})
