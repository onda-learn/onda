import { describe, expect, it } from 'vitest'
import { validateLessonForPublication, type LessonForPublication } from '../validate-lesson-for-publication.ts'
import { acceptedVideoUrls, rejectedVideoUrls } from './video-url-cases.ts'

const a = crypto.randomUUID()
const b = crypto.randomUUID()
const video = {
  kind: 'video',
  content: { source: 'link', url: 'https://youtu.be/dQw4w9WgXcQ', provider: 'youtube' },
} as const
const question = () => ({
  content: {
    prompt: 'Which?',
    choices: [
      { id: a, text: 'One' },
      { id: b, text: 'Two' },
    ],
  },
  key: { correct_choice_id: a, explanations: { [a]: 'Right.', [b]: 'Wrong.' } },
})
const quiz = (questions: { content: unknown; key: unknown }[] = [question()]) =>
  ({ kind: 'quiz', content: {}, questions }) as const
const lesson = (over: Partial<LessonForPublication> = {}): LessonForPublication => ({
  title: 'Ask open questions',
  goal: 'Ask a question that starts a conversation.',
  activities: [video, quiz()],
  ...over,
})
const rules = (l: LessonForPublication) => validateLessonForPublication(l).map((u) => u.rule)
const withQuestion = (q: { content: unknown; key: unknown }): LessonForPublication =>
  lesson({ activities: [video, quiz([q])] })

describe('validateLessonForPublication', () => {
  it('returns nothing for a publishable lesson', () => {
    expect(validateLessonForPublication(lesson())).toEqual([])
  })
  it('names a missing title', () => {
    expect(rules(lesson({ title: '  ' }))).toEqual(['lesson_title'])
    expect(rules(lesson({ title: null }))).toEqual(['lesson_title'])
  })
  it('names a missing goal', () => {
    expect(rules(lesson({ goal: '' }))).toEqual(['lesson_goal'])
  })
  it('names a lesson with neither a Video nor Slides', () => {
    expect(rules(lesson({ activities: [quiz()] }))).toEqual(['lesson_has_video_or_slides'])
  })
  it('accepts Slides in place of a Video, and refuses Slides alone', () => {
    const slides = { kind: 'slides', content: { slides: [{ id: a, layout: 'title', title: 'Hello' }] } } as const
    expect(rules(lesson({ activities: [slides, quiz()] }))).toEqual([])
    expect(rules(lesson({ activities: [slides] }))).toEqual(['lesson_has_quiz'])
  })
  it('names Slides whose content breaks the slide shape', () => {
    const bad = { kind: 'slides', content: { slides: [{ id: a, layout: 'points', title: 'x', points: [] }] } } as const
    expect(validateLessonForPublication(lesson({ activities: [bad, quiz()] }))).toEqual([
      { rule: 'content_shape', at: 'activities[0]' },
    ])
  })
  it('refuses a slide that names a file that is not a verified, kept slide image (E11-REQ-66)', () => {
    const file = crypto.randomUUID()
    const withImage = {
      kind: 'slides',
      content: { slides: [{ id: a, layout: 'image', image: { file_id: file, alt: 'A lighthouse' } }] },
    } as const
    const fact = { id: file, purpose: 'slide_image', status: 'verified', is_deleted: false }
    const refused = (imageFiles?: LessonForPublication['imageFiles']) =>
      validateLessonForPublication(lesson({ activities: [withImage, quiz()], imageFiles }))
    expect(refused([fact])).toEqual([])
    const unmet = [{ rule: 'slide_image', at: 'activities[0]' }]
    expect(refused([{ ...fact, purpose: 'video' }])).toEqual(unmet)
    expect(refused([{ ...fact, status: 'pending' }])).toEqual(unmet)
    expect(refused([{ ...fact, is_deleted: true }])).toEqual(unmet)
    expect(refused([])).toEqual(unmet)
    // No facts given is no proof: the slide is refused.
    expect(refused(undefined)).toEqual(unmet)
  })
  it('names a lesson with no Quiz', () => {
    expect(rules(lesson({ activities: [video] }))).toEqual(['lesson_has_quiz'])
  })
  it('keeps one activity required', () => {
    const optional = { ...video, isOptional: true }
    expect(rules(lesson({ activities: [optional, quiz()] }))).toEqual([])
    expect(validateLessonForPublication(lesson({ activities: [optional, { ...quiz(), isOptional: true }] }))).toEqual([
      { rule: 'lesson_has_required', at: 'activities' },
    ])
    expect(rules(lesson({ activities: [] }))).not.toContain('lesson_has_required')
  })

  it('names a Video with no accepted source', () => {
    const bad = { kind: 'video', content: { source: 'link', url: 'http://youtu.be/x', provider: 'youtube' } } as const
    expect(rules(lesson({ activities: [bad, quiz()] }))).toEqual(['video_source'])
  })
  it('names a Video whose provider differs from its link', () => {
    const bad = {
      kind: 'video',
      content: { source: 'link', url: 'https://vimeo.com/76979871', provider: 'youtube' },
    } as const
    expect(rules(lesson({ activities: [bad, quiz()] }))).toEqual(['video_source'])
  })
  it('names an upload with no file', () => {
    const bad = { kind: 'video', content: { source: 'upload' } } as const
    expect(rules(lesson({ activities: [bad, quiz()] }))).toEqual(['video_source'])
  })
  it('accepts an upload with a file', () => {
    const ok = { kind: 'video', content: { source: 'upload' }, file_id: crypto.randomUUID() } as const
    expect(rules(lesson({ activities: [ok, quiz()] }))).toEqual([])
  })
  it('names a Quiz with no question', () => {
    expect(rules(lesson({ activities: [video, quiz([])] }))).toEqual(['quiz_has_question'])
  })
  it('names a question with one choice', () => {
    const q = {
      content: { prompt: 'Q', choices: [{ id: a, text: 'One' }] },
      key: { correct_choice_id: a, explanations: { [a]: 'x' } },
    }
    expect(rules(withQuestion(q))).toEqual(['question_two_choices'])
  })
  it('names a question whose correct choice is not one of its choices', () => {
    const q = question()
    expect(rules(withQuestion({ ...q, key: { ...q.key, correct_choice_id: crypto.randomUUID() } }))).toEqual([
      'question_one_correct',
    ])
  })
  it('names a choice with no explanation', () => {
    const q = question()
    expect(rules(withQuestion({ ...q, key: { correct_choice_id: a, explanations: { [a]: 'Right.' } } }))).toEqual([
      'question_choice_explanations',
    ])
    expect(
      rules(withQuestion({ ...q, key: { correct_choice_id: a, explanations: { [a]: 'Right.', [b]: ' ' } } })),
    ).toEqual(['question_choice_explanations'])
  })
  it('names content that fails its schema', () => {
    const bad = { ...quiz(), content: { extra: 1 } }
    expect(rules(lesson({ activities: [video, bad] }))).toEqual(['content_shape'])
    expect(rules(withQuestion({ content: { prompt: 'Q' }, key: question().key }))).toEqual(['content_shape'])
    expect(rules(withQuestion({ content: question().content, key: { explanations: {} } }))).toEqual(['content_shape'])
  })
  it('returns every unmet rule, not only the first', () => {
    const q = question()
    const thin = { ...q, key: { correct_choice_id: a, explanations: { [a]: 'Right.' } } }
    expect(rules(lesson({ goal: '', activities: [video, quiz([thin]), quiz([])] }))).toEqual([
      'lesson_goal',
      'question_choice_explanations',
      'quiz_has_question',
    ])
  })
  it('says where each rule failed', () => {
    expect(validateLessonForPublication(lesson({ activities: [video, quiz([])] }))[0]?.at).toBe('activities[1]')
  })

  describe('video links: the shared list', () => {
    const withUrl = (url: string, provider: string) =>
      lesson({ activities: [{ kind: 'video', content: { source: 'link', url, provider } }, quiz()] })
    it.each(acceptedVideoUrls)('accepts $url', ({ url, provider }) => {
      expect(rules(withUrl(url, provider))).toEqual([])
    })
    it.each(rejectedVideoUrls)('refuses "$url"', ({ url }) => {
      expect(rules(withUrl(url, 'youtube'))).toEqual(['video_source'])
    })
  })
})
