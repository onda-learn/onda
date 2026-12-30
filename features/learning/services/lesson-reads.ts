import type { SupabaseClient } from '@supabase/supabase-js'
import type { Course, LessonListItem } from '@/features/learning/components/lesson-list'
import { countCompleted } from '@/features/learning/services/build-course-map'
import { replayPositionOf } from '@/features/learning/services/replay-position'
import { buildLessonList } from '@/features/learning/services/build-lesson-list'
import { buildSearchLessons } from '@/features/learning/services/build-search-lessons'
import type { SearchLesson } from '@/features/learning/components/lesson-search-list'
import { requireActiveMember } from '@/server/auth/active-member'
import {
  questionsShown,
  singleChoiceQuestionSchema,
  slidesContentSchema,
  videoContentSchema,
  type Slide,
  type VideoContent,
} from '@/server/lessons/lesson-content'
import { z } from 'zod'
import { fail, ok, type Result } from '@/server/result'
import { readAll, readByIds } from '@/server/supabase/read-all'
import type { Database } from '@/server/supabase/database.types'

// A link with a malformed id is a lesson that is not there.
const isId = (id: string) => z.uuid().safeParse(id).success

// Progress keeps the rows of retired steps. RLS hides those steps, so this inner join leaves their rows out of a count.
export const LIVE_STEP = 'lesson_activities!inner(id)'

// Every read here goes through the member client, so RLS decides what a member sees (AD-3, AD-7).
type Client = SupabaseClient<Database>

export type LessonQuestion = { id: string; position: number; prompt: string; choices: { id: string; text: string }[] }
const KINDS = ['video', 'slides', 'quiz'] as const
export type LessonActivity = {
  id: string
  kind: (typeof KINDS)[number]
  position: number
  title: string | null
  description: string | null
  video: VideoContent | null
  slides: Slide[]
  // Every question of a Quiz, in the author's order. One visit asks `questionsShown` of them, drawn at random.
  questions: LessonQuestion[]
  questionsShown: number
}
export type LessonView = {
  id: string
  title: string
  goal: string
  preview: boolean
  // The member created this lesson. An admin previews a member's submitted update, which is not theirs.
  isAuthor: boolean
  // What `approve_lesson` needs: the version this view was read at.
  version: number
  // The member finished the lesson and has not worked with its newest update.
  updatedSince: boolean
  // A shared lesson that no admin has approved. Its mark reads "not reviewed".
  notReviewed: boolean
  // A member who shared the lesson, shown while it waits and after it is published. Nothing else of the member.
  author: { displayName: string; avatar: string | null } | null
  lectureTitle: string | null
  activities: LessonActivity[]
  completed: string[]
  attemptedQuestionIds: string[]
}

function failure(where: string, error: { code?: string; message: string }): Result<never> {
  console.error(`lesson-reads ${where}: ${error.code ?? 'error'}: ${error.message}`)
  return fail('unavailable')
}

export const toQuestion = (row: { id: string; position: number; content: unknown }): LessonQuestion[] => {
  const parsed = singleChoiceQuestionSchema.safeParse(row.content)
  return parsed.success
    ? [{ id: row.id, position: row.position, prompt: parsed.data.prompt, choices: parsed.data.choices }]
    : []
}

export async function listLessons(
  client: Client,
  memberId: string,
): Promise<Result<{ courses: Course[]; otherLessons: LessonListItem[] }>> {
  const [courses, lectures, placements, lessons, progress] = await Promise.all([
    readAll((from, to) =>
      client
        .from('courses')
        .select('id, title, theme, is_featured, published_at, has_final_quiz')
        .eq('status', 'published')
        .order('published_at')
        .order('title')
        .order('id')
        .range(from, to),
    ),
    readAll((from, to) => client.from('lectures').select('id, course_id, title, position').order('id').range(from, to)),
    readAll((from, to) =>
      client.from('lecture_lessons').select('lecture_id, lesson_id, position').order('id').range(from, to),
    ),
    readAll((from, to) =>
      client
        .from('lessons')
        .select('id, title, status, lesson_activities(count)')
        .eq('status', 'published')
        .order('id')
        .range(from, to),
    ),
    readAll((from, to) =>
      client
        .from('activity_progress')
        .select(`lesson_id, activity_id, ${LIVE_STEP}`)
        .eq('member_id', memberId)
        .order('created_at')
        .order('id')
        .range(from, to),
    ),
  ])
  for (const r of [courses, lectures, placements, lessons, progress])
    if (r.error) return failure('listLessons', r.error)

  const activityCounts = Object.fromEntries(lessons.rows!.map((l) => [l.id, l.lesson_activities[0]?.count ?? 0]))
  return ok(
    buildLessonList({
      courses: courses.rows!,
      lectures: lectures.rows!,
      placements: placements.rows!,
      lessons: lessons.rows!.map((l) => ({ id: l.id, title: l.title ?? '', status: l.status })),
      activityCounts,
      completedCounts: countCompleted(progress.rows!),
    }),
  )
}

// The Lessons tab: every lesson the member can read, with the readable courses that hold it. RLS decides what each read returns.
export async function listSearchLessons(client: Client, memberId: string): Promise<Result<SearchLesson[]>> {
  const [courses, lectures, placements, lessons, progress] = await Promise.all([
    readAll((from, to) =>
      client.from('courses').select('id, title').eq('status', 'published').order('id').range(from, to),
    ),
    readAll((from, to) => client.from('lectures').select('id, course_id').order('id').range(from, to)),
    readAll((from, to) => client.from('lecture_lessons').select('lecture_id, lesson_id').order('id').range(from, to)),
    readAll((from, to) =>
      client
        .from('lessons')
        .select('id, title, status, lesson_activities(count)')
        .eq('status', 'published')
        .order('id')
        .range(from, to),
    ),
    readAll((from, to) =>
      client
        .from('activity_progress')
        .select(`lesson_id, activity_id, ${LIVE_STEP}`)
        .eq('member_id', memberId)
        .order('created_at')
        .order('id')
        .range(from, to),
    ),
  ])
  for (const r of [courses, lectures, placements, lessons, progress])
    if (r.error) return failure('listSearchLessons', r.error)
  return ok(
    buildSearchLessons({
      courses: courses.rows!,
      lectures: lectures.rows!,
      placements: placements.rows!,
      lessons: lessons.rows!.map((l) => ({ id: l.id, title: l.title ?? '', status: l.status })),
      activityCounts: Object.fromEntries(lessons.rows!.map((l) => [l.id, l.lesson_activities[0]?.count ?? 0])),
      completedCounts: countCompleted(progress.rows!),
    }),
  )
}

export async function getLessonView(client: Client, memberId: string, lessonId: string): Promise<Result<LessonView>> {
  const active = await requireActiveMember(client, memberId)
  if (!active.success) return active
  if (!isId(lessonId)) return fail('not_found')

  const lesson = await client
    .from('lessons')
    .select('id, title, goal, status, shared_at, created_by, version, edition, submitted_at, updates_lesson_id')
    .eq('id', lessonId)
    // A signal opts out of the render's fetch memo: openLesson reads again after accepting a share and must see the row.
    .abortSignal(new AbortController().signal)
    .maybeSingle()
  if (lesson.error) return failure('getLessonView lesson', lesson.error)
  if (!lesson.data) return fail('not_found')

  // An update that waits names the author of the lesson it updates.
  const sharedId = lesson.data.submitted_at ? lesson.data.updates_lesson_id : lesson.data.shared_at && lessonId

  const [activities, questions, progress, attempts, placement, author] = await Promise.all([
    client
      .from('lesson_activities')
      .select('id, kind, position, title, description, content')
      .eq('lesson_id', lessonId)
      .order('position'),
    client
      .from('quiz_questions')
      .select('id, activity_id, position, content')
      .eq('lesson_id', lessonId)
      .order('position'),
    client
      .from('activity_progress')
      .select(`activity_id, edition, ${LIVE_STEP}`)
      .eq('member_id', memberId)
      .eq('lesson_id', lessonId),
    client.from('question_attempts').select('question_id').eq('member_id', memberId).eq('lesson_id', lessonId),
    client.from('lecture_lessons').select('lecture_id').eq('lesson_id', lessonId).limit(1).maybeSingle(),
    sharedId ? client.rpc('lesson_author', { p_lesson: sharedId }) : null,
  ])
  for (const r of [activities, questions, progress, attempts, placement, author])
    if (r?.error) return failure('getLessonView', r.error)
  if (activities.data!.length === 0) return fail('not_found')

  const lecture = placement.data
    ? await client.from('lectures').select('title').eq('id', placement.data.lecture_id).maybeSingle()
    : null
  if (lecture?.error) return failure('getLessonView lecture', lecture.error)

  // A preview records nothing, so it has nothing to be behind.
  const preview = lesson.data.status === 'draft'
  const done = new Set(progress.data!.map((p) => p.activity_id))
  const updatedSince =
    !preview &&
    activities.data!.every((a) => done.has(a.id)) &&
    Math.max(...progress.data!.map((p) => p.edition)) < lesson.data.edition

  return ok({
    id: lesson.data.id,
    title: lesson.data.title ?? '',
    goal: lesson.data.goal ?? '',
    // RLS shows a draft to its author, and a submitted update to an admin too. A preview records nothing; a shared lesson records like a published one.
    preview,
    isAuthor: lesson.data.created_by === memberId,
    version: lesson.data.version,
    updatedSince,
    notReviewed: lesson.data.status === 'shared',
    author: author?.data?.[0] ? { displayName: author.data[0].display_name, avatar: author.data[0].avatar } : null,
    lectureTitle: lecture?.data?.title ?? null,
    // The table's CHECK allows no other kind, so a row of an unknown one is not a step.
    activities: activities.data!.flatMap((a) => {
      const kind = KINDS.find((k) => k === a.kind)
      if (!kind) return []
      const video = kind === 'video' ? videoContentSchema.safeParse(a.content) : null
      const slides = kind === 'slides' ? slidesContentSchema.safeParse(a.content) : null
      return [
        {
          id: a.id,
          kind,
          position: a.position,
          title: a.title,
          description: a.description,
          video: video?.success ? video.data : null,
          slides: slides?.success ? slides.data.slides : [],
          questions: kind === 'quiz' ? questions.data!.filter((q) => q.activity_id === a.id).flatMap(toQuestion) : [],
          questionsShown: questionsShown(a.content),
        },
      ]
    }),
    completed: progress.data!.map((p) => p.activity_id).sort(),
    attemptedQuestionIds: attempts.data!.map((a) => a.question_id),
  })
}

export type ReviewLesson = { lessonId: string; title: string; questions: { id: string; prompt: string }[] }

// The lessons with attempts by this member, each with the questions answered at least once.
export async function listReview(client: Client, memberId: string): Promise<Result<ReviewLesson[]>> {
  const active = await requireActiveMember(client, memberId)
  if (!active.success) return active

  const attempts = await readAll((from, to) =>
    client.from('question_attempts').select('question_id').eq('member_id', memberId).order('id').range(from, to),
  )
  if (attempts.error) return failure('listReview attempts', attempts.error)
  const questionIds = [...new Set(attempts.rows.map((a) => a.question_id))]
  if (questionIds.length === 0) return ok([])

  // A question of a deleted lesson is hidden by RLS and drops out here.
  const questions = await readByIds(questionIds, (ids, from, to) =>
    client
      .from('quiz_questions')
      .select('id, lesson_id, activity_id, position, content')
      .in('id', ids)
      .order('id')
      .range(from, to),
  )
  if (questions.error) return failure('listReview questions', questions.error)
  const lessonIds = [...new Set(questions.rows.map((q) => q.lesson_id))]
  const [lessons, activities, list] = await Promise.all([
    readByIds(lessonIds, (ids, from, to) =>
      client.from('lessons').select('id, title').in('id', ids).eq('status', 'published').order('id').range(from, to),
    ),
    readByIds(lessonIds, (ids, from, to) =>
      client.from('lesson_activities').select('id, position').in('lesson_id', ids).order('id').range(from, to),
    ),
    listLessons(client, memberId),
  ])
  if (lessons.error) return failure('listReview lessons', lessons.error)
  if (activities.error) return failure('listReview activities', activities.error)
  if (!list.success) return list
  // The review follows the lesson list: courses, lectures and lessons in order, then the loose lessons.
  const listed = [
    ...list.data.courses.flatMap((c) => c.lectures.flatMap((l) => l.lessons)),
    ...list.data.otherLessons,
  ].map((l) => l.id)
  const rank = (id: string) => {
    const i = listed.indexOf(id)
    return i < 0 ? listed.length : i
  }
  const activityPosition = new Map(activities.rows.map((a) => [a.id, a.position]))

  return ok(
    lessons.rows
      .map((l) => ({
        lessonId: l.id,
        title: l.title ?? '',
        questions: questions.rows
          .filter((q) => q.lesson_id === l.id)
          .sort(
            (a, b) =>
              (activityPosition.get(a.activity_id) ?? 0) - (activityPosition.get(b.activity_id) ?? 0) ||
              a.position - b.position,
          )
          .flatMap((q) => toQuestion(q).map((x) => ({ id: x.id, prompt: x.prompt }))),
      }))
      .filter((l) => l.questions.length > 0)
      .sort((a, b) => rank(a.lessonId) - rank(b.lessonId) || a.title.localeCompare(b.title)),
  )
}

export type ReviewQuestion = {
  lessonId: string
  lessonTitle: string
  activityId: string
  question: LessonQuestion
  // null: the member has not answered it.
  earlierChoiceId: string | null
  replayPosition: number
}

// A question the member has answered before, with the choice they gave last. Never the key.
export async function getReviewQuestion(
  client: Client,
  memberId: string,
  questionId: string,
): Promise<Result<ReviewQuestion>> {
  const active = await requireActiveMember(client, memberId)
  if (!active.success) return active
  if (!isId(questionId)) return fail('not_found')

  const [attempt, question] = await Promise.all([
    client
      .from('question_attempts')
      .select('response')
      .eq('member_id', memberId)
      .eq('question_id', questionId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    client
      .from('quiz_questions')
      .select('id, lesson_id, activity_id, position, content')
      .eq('id', questionId)
      .maybeSingle(),
  ])
  if (attempt.error) return failure('getReviewQuestion attempt', attempt.error)
  if (question.error) return failure('getReviewQuestion question', question.error)
  const earlier = attempt.data?.response
  const earlierChoiceId =
    typeof earlier === 'object' && earlier !== null && 'choice_id' in earlier && typeof earlier.choice_id === 'string'
      ? earlier.choice_id
      : null
  const [parsed] = question.data ? toQuestion(question.data) : []
  if (!question.data || !parsed) return fail('not_found')

  const [lesson, activities] = await Promise.all([
    client.from('lessons').select('title').eq('id', question.data.lesson_id).maybeSingle(),
    client
      .from('lesson_activities')
      .select('id, kind, position')
      .eq('lesson_id', question.data.lesson_id)
      .order('position'),
  ])
  if (lesson.error) return failure('getReviewQuestion lesson', lesson.error)
  if (activities.error) return failure('getReviewQuestion activities', activities.error)
  const { lesson_id, activity_id } = question.data
  const quizPosition = activities.data.find((a) => a.id === activity_id)?.position ?? 1
  const replayPosition = replayPositionOf(activities.data, quizPosition)

  return ok({
    lessonId: lesson_id,
    lessonTitle: lesson.data?.title ?? '',
    activityId: activity_id,
    question: parsed,
    earlierChoiceId,
    replayPosition,
  })
}
