import { describe, expect, it } from 'vitest'
import { learnerPath } from '../learner-path.ts'

const day = (n: number) => new Date(Date.UTC(2026, 11, n, 9)).toISOString()
const base = {
  timeZone: 'UTC',
  now: day(22),
  ratings: [],
  reviewWaits: false,
  lessonTitles: {},
  questionPrompts: {},
  activityCounts: {},
}

describe('learnerPath', () => {
  it('lists finished lessons newest first, at most 20, and hides a lesson with no title (removed or unpublished)', () => {
    const lessonTitles: Record<string, string> = {}
    const completions: { lessonId: string; activityId: string; at: string }[] = []
    const activityCounts: Record<string, number> = { gone: 1 }
    for (let i = 1; i <= 21; i++) {
      lessonTitles[`l${i}`] = `Lesson ${i}`
      activityCounts[`l${i}`] = 1
      completions.push({ lessonId: `l${i}`, activityId: `a${i}`, at: new Date(Date.UTC(2026, 10, i, 9)).toISOString() })
    }
    completions.push({ lessonId: 'gone', activityId: 'ag', at: day(21) })
    const { lessons } = learnerPath({ ...base, completions, attempts: [], lessonTitles, activityCounts })
    expect(lessons).toHaveLength(20)
    expect(lessons[0]).toEqual({ lesson: 'Lesson 21', day: '2026-11-21' })
    expect(lessons.map((l) => l.lesson)).not.toContain('Lesson 1')
  })

  it('lists a question only when its latest checked answer is wrong, newest first, at most 10', () => {
    const attempts = [
      { questionId: 'q0', lessonId: 'l', isCorrect: false, at: day(1) },
      { questionId: 'q0', lessonId: 'l', isCorrect: true, at: day(2) },
      ...Array.from({ length: 11 }, (_, i) => ({
        questionId: `w${i}`,
        lessonId: 'l',
        isCorrect: false,
        at: day(i + 3),
      })),
    ]
    const questionPrompts = Object.fromEntries(attempts.map((a) => [a.questionId, `Prompt ${a.questionId}`]))
    const { weakQuestions } = learnerPath({
      ...base,
      completions: [],
      attempts,
      lessonTitles: { l: 'Open' },
      questionPrompts,
    })
    expect(weakQuestions).toHaveLength(10)
    expect(weakQuestions[0]).toEqual({ question: 'Prompt w10', lesson: 'Open' })
    expect(weakQuestions.map((q) => q.question)).not.toContain('Prompt q0')
  })

  it('holds no count of waiting items and no count of missed days (E10-REQ-3)', () => {
    const path = learnerPath({
      ...base,
      reviewWaits: true,
      completions: [{ lessonId: 'l', activityId: 'a', at: day(10) }],
      attempts: [],
      lessonTitles: { l: 'Open' },
      activityCounts: { l: 1 },
    })
    expect(path.reviewWaits).toBe(true)
    expect(path.streak).toBe(0)
    expect(Object.keys(path).toSorted()).toEqual(['lessons', 'reviewWaits', 'stars', 'streak', 'weakQuestions'])
    expect(JSON.stringify(path)).not.toMatch(/due|missed|away|ago|count/i)
  })

  it('reports stars and streak from the My Ocean rule', () => {
    const completions = [{ lessonId: 'l', activityId: 'a', at: day(21) }]
    const path = learnerPath({
      ...base,
      completions,
      attempts: [],
      lessonTitles: { l: 'Open' },
      activityCounts: { l: 1 },
    })
    expect(path).toMatchObject({ stars: 4, streak: 1 })
  })
})
