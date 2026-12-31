import {
  quizContentSchema,
  singleChoiceKeySchema,
  singleChoiceQuestionSchema,
  slidesContentSchema,
  videoContentSchema,
} from './lesson-content.ts'
import { unusableImageIds, type ImageFileFact } from './slide-image-refs.ts'
import { classifyVideoUrl } from './video-url.ts'

// The rules of docs/features/lesson-publication.md, by name.
export type PublicationRule =
  | 'lesson_title'
  | 'lesson_goal'
  | 'lesson_has_video_or_slides'
  | 'lesson_has_quiz'
  | 'lesson_has_required'
  | 'video_source'
  | 'slide_image'
  | 'quiz_has_question'
  | 'question_two_choices'
  | 'question_one_correct'
  | 'question_choice_explanations'
  | 'content_shape'

export type UnmetRule = { rule: PublicationRule; at: string }

export type LessonForPublication = {
  title: string | null
  goal: string | null
  activities: {
    kind: 'video' | 'slides' | 'quiz'
    content: unknown
    file_id?: string | null
    isOptional?: boolean
    questions?: { content: unknown; key: unknown }[]
  }[]
  // The `files` rows that the Slides name. Without them a slide that names an image is refused.
  imageFiles?: ImageFileFact[]
}

const blank = (s: string | null) => s === null || s.trim() === ''

// Returns every unmet rule, not only the first. A part whose JSON fails its schema reports `content_shape` only.
export function validateLessonForPublication(lesson: LessonForPublication): UnmetRule[] {
  const unmet: UnmetRule[] = []
  const add = (rule: PublicationRule, at: string) => unmet.push({ rule, at })

  if (blank(lesson.title)) add('lesson_title', 'title')
  if (blank(lesson.goal)) add('lesson_goal', 'goal')
  if (!lesson.activities.some((a) => a.kind === 'video' || a.kind === 'slides'))
    add('lesson_has_video_or_slides', 'activities')
  if (!lesson.activities.some((a) => a.kind === 'quiz')) add('lesson_has_quiz', 'activities')
  if (lesson.activities.length > 0 && lesson.activities.every((a) => a.isOptional))
    add('lesson_has_required', 'activities')

  lesson.activities.forEach((activity, i) => {
    const at = `activities[${i}]`
    if (activity.kind === 'video') {
      const content = videoContentSchema.safeParse(activity.content)
      if (!content.success) return add('content_shape', at)
      const v = content.data
      // An upload counts when it has a file; the file's own check (verified, purpose video) belongs to the upload flow.
      const link = v.source === 'link' ? classifyVideoUrl(v.url) : null
      const ok = v.source === 'upload' ? Boolean(activity.file_id) : link?.ok === true && link.provider === v.provider
      if (!ok) add('video_source', at)
      return
    }
    if (activity.kind === 'slides') {
      const slides = slidesContentSchema.safeParse(activity.content)
      if (!slides.success) return add('content_shape', at)
      if (unusableImageIds(slides.data, lesson.imageFiles ?? []).length > 0) add('slide_image', at)
      return
    }
    if (!quizContentSchema.safeParse(activity.content).success) add('content_shape', at)
    const questions = activity.questions ?? []
    if (questions.length === 0) return add('quiz_has_question', at)
    questions.forEach((q, j) => {
      const qat = `${at}.questions[${j}]`
      const content = singleChoiceQuestionSchema.safeParse(q.content)
      const key = singleChoiceKeySchema.safeParse(q.key)
      if (!content.success || !key.success) return add('content_shape', qat)
      const ids = content.data.choices.map((c) => c.id)
      if (ids.length < 2) add('question_two_choices', qat)
      if (!ids.includes(key.data.correct_choice_id)) add('question_one_correct', qat)
      if (!ids.every((id) => !blank(key.data.explanations[id] ?? null))) add('question_choice_explanations', qat)
    })
  })
  return unmet
}
