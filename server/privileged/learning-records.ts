import type { SupabaseClient } from '@supabase/supabase-js'
import { requireActiveMember } from '@/server/auth/active-member'
import { questionsShown, singleChoiceKeySchema, singleChoiceQuestionSchema } from '@/server/lessons/lesson-content'
import { scoreSingleChoice } from '@/server/lessons/score-single-choice'
import { systemClock, type Clock } from '@/server/review/clock'
import { localMidnight } from '@/server/review/local-day'
import { fail, ok, type Result } from '@/server/result'
import type { Database } from '@/server/supabase/database.types'
import { readByIds } from '@/server/supabase/read-all'

// Scoring and learning-record writes (ADR-0011). The member client proves the right first; the service
// client then reads a key or writes a record. It never returns one member's records to another member (AD-7).
type Client = SupabaseClient<Database>
export type Deps = { member: Client; service: Client; clock?: Clock }

const UNIQUE_VIOLATION = '23505'
const CHECK_VIOLATION = '23514'

export type ScoreInput = { attemptId: string; questionId: string; choiceId: string }
export type ScoreResult = { isCorrect: boolean; explanation: string; progressSaved: boolean; quizComplete: boolean }

// The raw error stays in the server log. The caller gets a registry code only.
function dbFailure(where: string, error: { code?: string; message: string }): Result<never> {
  if (error.code === CHECK_VIOLATION) return fail('invalid')
  console.error(`learning-records ${where}: ${error.code ?? 'error'}: ${error.message}`)
  return fail('unavailable')
}

const requireActive = ({ member }: Deps, memberId: string) => requireActiveMember(member, memberId)

// A member reads a shared or published lesson and stores records for it. Only the author reads a draft, which makes the call a preview (ADR-0011 decision 13, ADR-0035 decision 11).
async function lessonStatus({ member }: Deps, lessonId: string): Promise<Result<{ preview: boolean }>> {
  const { data, error } = await member.from('lessons').select('status').eq('id', lessonId).maybeSingle()
  if (error) return dbFailure('lessonStatus', error)
  return data ? ok({ preview: data.status === 'draft' }) : fail('not_found')
}

const choiceOf = (response: unknown) =>
  typeof response === 'object' && response !== null && 'choice_id' in response && typeof response.choice_id === 'string'
    ? response.choice_id
    : null

async function readKey({ service }: Deps, questionId: string) {
  const { data, error } = await service
    .from('quiz_question_keys')
    .select('key')
    .eq('question_id', questionId)
    .maybeSingle()
  if (error) return dbFailure('readKey', error)
  const key = singleChoiceKeySchema.safeParse(data?.key)
  return key.success ? ok(key.data) : fail('unavailable')
}

async function storedAttempt({ member }: Deps, memberId: string, attemptId: string) {
  const { data, error } = await member
    .from('question_attempts')
    .select('question_id, response, is_correct')
    .eq('id', attemptId)
    .eq('member_id', memberId)
    .maybeSingle()
  return error ? dbFailure('storedAttempt', error) : ok(data)
}

// A new review item is due at the start of the next day in the organization's time zone (E09-REQ-3).
const reviewDue = ({ clock = systemClock() }: Deps) => localMidnight(clock.now(), clock.timeZone, 1).toISOString()

// One transaction stores the completion and, when the lesson is finished, the member's review items of that lesson.
async function insertProgress(
  deps: Deps,
  memberId: string,
  activityId: string,
  lessonId: string,
): Promise<Result<null>> {
  const { error } = await deps.service.rpc('complete_activity', {
    p_member: memberId,
    p_activity: activityId,
    p_lesson: lessonId,
    p_due_at: reviewDue(deps),
  })
  return error ? dbFailure('insertProgress', error) : ok(null)
}

// Stores the Quiz's progress once the member has answered right as many different questions as a visit asks, or all of
// them when it holds fewer (E01-REQ-12.2). Returns true when the Quiz is complete and stored, false while it is not.
async function completeQuizIfRight(
  deps: Deps,
  memberId: string,
  activityId: string,
  lessonId: string,
): Promise<Result<boolean>> {
  const activity = await deps.member.from('lesson_activities').select('content').eq('id', activityId).single()
  if (activity.error) return dbFailure('completeQuiz activity', activity.error)
  const questions = await deps.member.from('quiz_questions').select('id').eq('activity_id', activityId)
  if (questions.error) return dbFailure('completeQuiz questions', questions.error)
  const ids = questions.data.map((q) => q.id)
  const attempts = await readByIds(ids, (chunk, from, to) =>
    deps.member
      .from('question_attempts')
      .select('question_id')
      .eq('member_id', memberId)
      .eq('is_correct', true)
      .in('question_id', chunk)
      .order('id')
      .range(from, to),
  )
  if (attempts.error) return dbFailure('completeQuiz attempts', attempts.error)
  const right = new Set(attempts.rows.map((a) => a.question_id))
  if (ids.length === 0 || right.size < Math.min(questionsShown(activity.data.content), ids.length)) {
    // A Quiz completed earlier stays complete, and an answer in it still reaches review through insertProgress.
    const earlier = await deps.member
      .from('activity_progress')
      .select('activity_id')
      .eq('member_id', memberId)
      .eq('activity_id', activityId)
      .maybeSingle()
    if (earlier.error) return dbFailure('completeQuiz progress', earlier.error)
    if (!earlier.data) {
      // An optional Quiz can stay open in a finished lesson. The question still enters review.
      const review = await deps.service.rpc('add_review_items', {
        p_member: memberId,
        p_lesson: lessonId,
        p_due_at: reviewDue(deps),
      })
      return review.error ? dbFailure('completeQuiz review', review.error) : ok(false)
    }
  }
  const stored = await insertProgress(deps, memberId, activityId, lessonId)
  return stored.success ? ok(true) : stored
}

export async function scoreAnswer(
  deps: Deps,
  memberId: string,
  { attemptId, questionId, choiceId }: ScoreInput,
): Promise<Result<ScoreResult>> {
  const active = await requireActive(deps, memberId)
  if (!active.success) return active

  const found = await deps.member
    .from('quiz_questions')
    .select('activity_id, lesson_id, content')
    .eq('id', questionId)
    .maybeSingle()
  if (found.error) return dbFailure('scoreAnswer question', found.error)
  if (!found.data) return fail('not_found')
  const { activity_id: activityId, lesson_id: lessonId } = found.data
  const question = singleChoiceQuestionSchema.safeParse(found.data.content)
  if (!question.success) return fail('unavailable')

  const lesson = await lessonStatus(deps, lessonId)
  if (!lesson.success) return lesson
  const key = await readKey(deps, questionId)
  if (!key.success) return key

  // A repeated attempt id scores the stored choice again, so both responses match (E01-REQ-10.1).
  let stored = lesson.data.preview ? ok(null) : await storedAttempt(deps, memberId, attemptId)
  if (!stored.success) return stored
  if (stored.data && stored.data.question_id !== questionId) return fail('conflict')

  const scored = scoreSingleChoice(question.data, key.data, (stored.data && choiceOf(stored.data.response)) ?? choiceId)
  if (!scored.success) return scored
  const isCorrect = stored.data?.is_correct ?? scored.data.isCorrect
  const result = { isCorrect, explanation: scored.data.explanation }
  if (lesson.data.preview) return ok({ ...result, progressSaved: true, quizComplete: true })

  if (!stored.data) {
    const { error } = await deps.service.from('question_attempts').insert({
      id: attemptId,
      member_id: memberId,
      question_id: questionId,
      lesson_id: lessonId,
      response: { choice_id: choiceId },
      is_correct: isCorrect,
    })
    if (error) {
      // The id may belong to another member, or a twin request may have won the race.
      if (error.code !== UNIQUE_VIOLATION) return dbFailure('scoreAnswer insert', error)
      stored = await storedAttempt(deps, memberId, attemptId)
      if (!stored.success) return stored
      if (!stored.data) return fail('conflict')
    }
  }

  // A failed progress save does not undo the attempt: the learner retries the save only (E01-REQ-18.2).
  const progress = await completeQuizIfRight(deps, memberId, activityId, lessonId)
  return ok({ ...result, progressSaved: progress.success, quizComplete: progress.success && progress.data })
}

// Video: the browser reported `ended` (E01-REQ-12.1). Quiz: used to retry a failed save.
export async function completeActivity(
  deps: Deps,
  memberId: string,
  { activityId }: { activityId: string },
): Promise<Result<{ saved: boolean }>> {
  const active = await requireActive(deps, memberId)
  if (!active.success) return active
  const { data, error } = await deps.member
    .from('lesson_activities')
    .select('kind, lesson_id')
    .eq('id', activityId)
    .maybeSingle()
  if (error) return dbFailure('completeActivity', error)
  if (!data) return fail('not_found')
  const lesson = await lessonStatus(deps, data.lesson_id)
  if (!lesson.success) return lesson
  if (lesson.data.preview) return ok({ saved: false })

  if (data.kind === 'quiz') {
    const done = await completeQuizIfRight(deps, memberId, activityId, data.lesson_id)
    // Not an error: the retry may follow a wrong answer whose progress read failed.
    return done.success ? ok({ saved: done.data }) : done
  }
  const stored = await insertProgress(deps, memberId, activityId, data.lesson_id)
  return stored.success ? ok({ saved: true }) : stored
}

// The member's latest attempt at a question, with its explanation, for the review reveal (E01-REQ-17.1).
export async function explainEarlierAnswer(deps: Deps, memberId: string, { questionId }: { questionId: string }) {
  const active = await requireActive(deps, memberId)
  if (!active.success) return active
  const { data, error } = await deps.member
    .from('question_attempts')
    .select('response, is_correct')
    .eq('member_id', memberId)
    .eq('question_id', questionId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) return dbFailure('explainEarlierAnswer', error)
  const choiceId = data && choiceOf(data.response)
  if (!data || !choiceId) return fail('not_found')
  const key = await readKey(deps, questionId)
  if (!key.success) return key
  return ok({ choiceId, isCorrect: data.is_correct, explanation: key.data.explanations[choiceId] ?? '' })
}
