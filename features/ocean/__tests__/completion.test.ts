import { beforeEach, expect, it, vi } from 'vitest'
import { finishStep } from '@/features/learning/services/finish-step'
import { getCompletion } from '@/features/ocean/services/ocean-reads'

const { oceanFacts } = vi.hoisted(() => ({ oceanFacts: vi.fn() }))
vi.mock('@/server/privileged/ocean-reads-server', () => ({ oceanFacts }))

const at = (lessonId: string, day: number) => ({
  lessonId,
  activityId: `${lessonId}-1`,
  at: `2026-01-0${day}T09:00:00Z`,
})
const facts = (attempts: { lessonId: string; at: string }[] = []) => ({
  success: true,
  // The rows come in no useful order, and `open` still has an activity to do.
  data: {
    completions: [at('second', 2), at('open', 3), at('first', 1)],
    attempts,
    activityCounts: { first: 1, second: 1, open: 2 },
  },
})
const completionOf = (lessonId: string) => getCompletion({} as never, 'me', lessonId)

beforeEach(() => oceanFacts.mockResolvedValue(facts()))

it('lists the finished lessons, the first finished first, with the rewards of this one', async () => {
  expect(await completionOf('second')).toEqual({
    success: true,
    data: { rewards: { daily: 1, lesson: 3, bonus: null }, finished: ['first', 'second'] },
  })
})

it('keeps the order after a repeat, which earns no lesson reward', async () => {
  oceanFacts.mockResolvedValue(facts([{ lessonId: 'first', at: '2026-01-04T09:00:00Z' }]))
  expect(await completionOf('first')).toMatchObject({
    data: { rewards: { lesson: 0 }, finished: ['first', 'second'] },
  })
})

it('passes a failed read on', async () => {
  oceanFacts.mockResolvedValue({ success: false, error: 'unavailable' })
  expect(await completionOf('first')).toEqual({ success: false, error: 'unavailable' })
})

it('still announces the finished course and its quiz after a retry of the last question', async () => {
  oceanFacts.mockResolvedValue(facts([{ lessonId: 'second', at: '2026-01-02T09:00:20Z' }]))
  const lesson = (id: string) => ({ id, title: id, activityCount: 1, completed: 1, href: `/lessons/${id}`, done: true })
  const course = {
    id: 'c1',
    title: 'Course one',
    theme: 'space' as const,
    hasFinalQuiz: true,
    lectures: [{ id: 'lec', title: 'Lecture', lessons: [lesson('first'), lesson('second')] }],
    done: 2,
    total: 2,
    href: '/courses/c1',
  }
  const completion = await completionOf('second')
  expect(
    finishStep(
      { courses: [course], target: null, hasLessons: true },
      'second',
      completion.success ? completion.data : null,
    ),
  ).toEqual({
    next: { kind: 'quiz', href: '/courses/c1/quiz' },
    course: { title: 'Course one', done: 2, total: 2, mapHref: '/courses/c1?from=second' },
    finishedCourse: 'Course one',
  })
})
