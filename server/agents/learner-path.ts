// What Mây reads of the learner's path (E10-REQ-2). The numbers come from My Ocean's own rule, so Mây and the home page agree.
// Relative imports only: the worker loads this file without the `@/` alias.
import { deriveOcean } from '../../features/ocean/services/derive-ocean.ts'

const MAX_LESSONS = 20
const MAX_QUESTIONS = 10
const MAX_PROMPT = 300

export type PathInput = {
  completions: { lessonId: string; activityId: string; at: string }[]
  attempts: { questionId: string; lessonId: string; isCorrect: boolean; at: string }[]
  ratings: { at: string; endsReview: boolean }[]
  activityCounts: Record<string, number>
  // Only the lessons and questions the learner may read have an entry. Anything else is left out of the result.
  lessonTitles: Record<string, string>
  questionPrompts: Record<string, string>
  reviewWaits: boolean
  timeZone: string
  now: string
}

const dayOf = (at: string, timeZone: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(at))
const newest = (a: string, b: string) => Date.parse(b) - Date.parse(a)

// No count of waiting items and no count of missed days: Mây never speaks of either (E10-REQ-3).
export function learnerPath(input: PathInput) {
  const ocean = deriveOcean(input)
  const lessons = ocean.lessons
    .filter((l) => input.lessonTitles[l.lessonId] !== undefined)
    .toSorted((a, b) => newest(a.completedAt, b.completedAt))
    .slice(0, MAX_LESSONS)
    .map((l) => ({ lesson: input.lessonTitles[l.lessonId]!, day: dayOf(l.completedAt, input.timeZone) }))

  const latest = new Map<string, PathInput['attempts'][number]>()
  for (const a of input.attempts) {
    const seen = latest.get(a.questionId)
    if (!seen || Date.parse(a.at) > Date.parse(seen.at)) latest.set(a.questionId, a)
  }
  const weakQuestions = [...latest.values()]
    .filter(
      (a) =>
        !a.isCorrect &&
        input.questionPrompts[a.questionId] !== undefined &&
        input.lessonTitles[a.lessonId] !== undefined,
    )
    .toSorted((a, b) => newest(a.at, b.at))
    .slice(0, MAX_QUESTIONS)
    .map((a) => ({
      question: input.questionPrompts[a.questionId]!.slice(0, MAX_PROMPT),
      lesson: input.lessonTitles[a.lessonId]!,
    }))

  return { lessons, weakQuestions, reviewWaits: input.reviewWaits, stars: ocean.stars.total, streak: ocean.streak }
}
