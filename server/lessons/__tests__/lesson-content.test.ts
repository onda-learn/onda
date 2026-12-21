import { describe, expect, it } from 'vitest'
import { quizContentSchema, singleChoiceKeySchema, singleChoiceQuestionSchema, videoContentSchema } from '../lesson-content.ts'

const a = crypto.randomUUID()
const b = crypto.randomUUID()

describe('videoContentSchema', () => {
  it('accepts a link with url and provider', () => {
    expect(videoContentSchema.safeParse({ source: 'link', url: 'https://youtu.be/dQw4w9WgXcQ', provider: 'youtube' }).success).toBe(true)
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
    expect(singleChoiceQuestionSchema.safeParse({ prompt: 'Which?', choices: [{ id: a, text: 'One' }, { id: b, text: 'Two' }] }).success).toBe(true)
  })
  it.each([
    ['a blank prompt', { prompt: ' ', choices: [{ id: a, text: 'One' }] }],
    ['a choice with no text', { prompt: 'Q', choices: [{ id: a, text: '' }] }],
    ['a choice id that is not a uuid', { prompt: 'Q', choices: [{ id: 'one', text: 'One' }] }],
    ['a repeated choice id', { prompt: 'Q', choices: [{ id: a, text: 'One' }, { id: a, text: 'Two' }] }],
    ['no choices field', { prompt: 'Q' }],
  ])('rejects %s', (_, content) => {
    expect(singleChoiceQuestionSchema.safeParse(content).success).toBe(false)
  })
})

describe('singleChoiceKeySchema', () => {
  it('accepts a correct id and explanations by choice id', () => {
    expect(singleChoiceKeySchema.safeParse({ correct_choice_id: a, explanations: { [a]: 'Yes', [b]: 'No' } }).success).toBe(true)
  })
  it.each([
    ['no correct id', { explanations: { [a]: 'Yes' } }],
    ['a correct id that is not a uuid', { correct_choice_id: 'a', explanations: {} }],
    ['an explanation that is not text', { correct_choice_id: a, explanations: { [a]: 3 } }],
  ])('rejects %s', (_, key) => {
    expect(singleChoiceKeySchema.safeParse(key).success).toBe(false)
  })
})
