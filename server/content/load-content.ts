import type { SupabaseClient } from '@supabase/supabase-js'
import { parseTranscript } from '../lessons/parse-transcript.ts'
import { slidesContentSchema } from '../lessons/lesson-content.ts'
import { classifyVideoUrl } from '../lessons/video-url.ts'
import { validateLessonForPublication, type LessonForPublication } from '../lessons/validate-lesson-for-publication.ts'
import type { SeedContent, SeedLesson } from './types.ts'

// The files that lessons may name. The caller stores them before it inserts.
export type ContentFiles = { imageFiles?: LessonForPublication['imageFiles']; videoFileId?: string }

type Row = Record<string, unknown>

// A lesson as the tables hold it: parts with ids, and keys apart from questions.
function build(lesson: SeedLesson, adminId: string, files: ContentFiles) {
  const id = crypto.randomUUID()
  const activities: Row[] = []
  const questions: Row[] = []
  const keys: Row[] = []
  const captions: Row[] = []
  const flashcards = (lesson.flashcards ?? []).map((f, i) => ({
    id: crypto.randomUUID(),
    lesson_id: id,
    position: i + 1,
    front: f.front,
    back: f.back,
  }))
  const rawReferences = lesson.references ?? []
  if (rawReferences.length > 5) throw new Error(`"${lesson.title}": at most 5 references allowed`)
  const references: Row[] = rawReferences.map((r, i) => {
    const title = r.title.trim()
    const text = r.text.trim()
    if (title.length < 1 || title.length > 120)
      throw new Error(`"${lesson.title}": reference ${i + 1} title must be 1 to 120 characters`)
    if (text.length < 1 || text.length > 30000)
      throw new Error(`"${lesson.title}": reference ${i + 1} text must be 1 to 30,000 characters`)
    return {
      id: crypto.randomUUID(),
      lesson_id: id,
      kind: 'reference',
      content: { title, text, position: i + 1 },
    }
  })
  const forValidation: LessonForPublication = {
    title: lesson.title,
    goal: lesson.goal,
    activities: [],
    imageFiles: files.imageFiles,
  }

  lesson.activities.forEach((a, i) => {
    const activityId = crypto.randomUUID()
    const check: LessonForPublication['activities'][number] = { kind: a.kind, content: {}, questions: [] }
    let transcript: unknown
    if (a.kind === 'video' && 'upload' in a) {
      check.content = { source: 'upload' }
      check.file_id = files.videoFileId
    } else if (a.kind === 'video') {
      const passagesOf = (text: string, what: string) => {
        const parsed = parseTranscript(text)
        if (!parsed.ok) throw new Error(`"${lesson.title}": ${what} ${parsed.reason}`)
        return parsed.passages
      }
      if (a.transcript !== undefined) transcript = passagesOf(a.transcript, 'transcript')
      for (const [language, text] of Object.entries(a.captions ?? {})) {
        captions.push({
          activity_id: activityId,
          lesson_id: id,
          language,
          passages: passagesOf(text, `captions ${language}`),
        })
      }
      const found = classifyVideoUrl(a.url)
      // A rejected link still goes to the validator, which names the rule.
      check.content = { source: 'link', url: a.url, provider: found.ok ? found.provider : 'youtube' }
    } else if (a.kind === 'slides') {
      // The same schema the database mirrors, so a deck that breaks the shape fails here with its path.
      const content = { slides: a.slides.map((s) => ({ id: crypto.randomUUID(), ...s })) }
      const parsed = slidesContentSchema.safeParse(content)
      if (!parsed.success) throw new Error(`"${lesson.title}": slides ${parsed.error.message}`)
      check.content = content
    } else {
      a.questions.forEach((q, j) => {
        const choices = q.choices.map((c) => ({
          id: crypto.randomUUID(),
          text: c.text,
          explanation: c.explanation,
          correct: c.correct === true,
        }))
        const questionId = crypto.randomUUID()
        const content = { prompt: q.prompt, choices: choices.map(({ id: cid, text }) => ({ id: cid, text })) }
        const key = {
          correct_choice_id: choices.find((c) => c.correct)?.id ?? '',
          explanations: Object.fromEntries(choices.map((c) => [c.id, c.explanation])),
        }
        check.questions?.push({ content, key })
        questions.push({
          id: questionId,
          activity_id: activityId,
          lesson_id: id,
          kind: 'single_choice',
          position: j + 1,
          content,
        })
        keys.push({ question_id: questionId, lesson_id: id, key })
      })
    }
    forValidation.activities.push(check)
    activities.push({
      id: activityId,
      lesson_id: id,
      kind: a.kind,
      position: i + 1,
      title: a.title ?? null,
      description: a.description ?? null,
      content: check.content,
      file_id: check.file_id ?? null,
      transcript: transcript ?? null,
    })
  })

  const row = {
    id,
    title: lesson.title,
    goal: lesson.goal,
    content_language: lesson.contentLanguage,
    created_by: adminId,
  }
  return { lesson, row, activities, questions, keys, captions, flashcards, references, forValidation }
}

const must = ({ error }: { error: { message: string } | null }, what: string) => {
  if (error) throw new Error(`${what}: ${error.message}`)
}

// Builds every row and checks every publication rule, so bad content writes nothing.
export function prepareContent(content: SeedContent, adminId: string, files: ContentFiles = {}) {
  const lessons = content.lessons.map((l) => build(l, adminId, files))
  const broken = lessons.flatMap((b) =>
    validateLessonForPublication(b.forValidation).map((u) => `  "${b.lesson.title}": ${u.rule} at ${u.at}`),
  )
  if (broken.length > 0) throw new Error(`lessons break publication rules:\n${broken.join('\n')}`)

  const courses = content.courses.map((c) => ({
    ...c,
    row: {
      id: crypto.randomUUID(),
      title: c.title,
      theme: c.theme,
      is_featured: c.is_featured ?? false,
      cover_preset: c.cover_preset ?? null,
      description: c.description,
      created_by: adminId,
    },
  }))
  return { adminId, lessons, courses }
}

// Courses go in first as drafts and are published last: an interrupted load shows members no half course.
export async function insertContent(
  client: SupabaseClient,
  { adminId, lessons: built, courses }: ReturnType<typeof prepareContent>,
): Promise<void> {
  must(
    await client
      .from('courses')
      .insert(courses.map((c) => ({ ...c.row, audience: c.audience ?? 'everyone', status: 'draft' }))),
    'courses',
  )
  must(await client.from('lessons').insert(built.map((b) => b.row)), 'lessons')
  must(await client.from('lesson_activities').insert(built.flatMap((b) => b.activities)), 'activities')
  must(await client.from('lesson_captions').insert(built.flatMap((b) => b.captions)), 'captions')
  must(await client.from('quiz_questions').insert(built.flatMap((b) => b.questions)), 'questions')
  must(await client.from('quiz_question_keys').insert(built.flatMap((b) => b.keys)), 'keys')
  must(await client.from('lesson_flashcards').insert(built.flatMap((b) => b.flashcards)), 'flashcards')
  const references = built.flatMap((b) => b.references)
  if (references.length > 0) must(await client.from('lesson_sources').insert(references), 'references')

  // A published lesson refuses new parts, so it is published after its parts exist.
  const published = built.filter((b) => b.lesson.status === 'published').map((b) => b.row.id)
  must(
    await client
      .from('lessons')
      .update({ status: 'published', published_at: new Date().toISOString(), published_by: adminId })
      .in('id', published),
    'publish',
  )

  const idOf = new Map(built.map((b) => [b.lesson.key, b.row.id as string]))
  const lectureRows = courses.flatMap((c) =>
    c.lectures.map((l, li) => ({
      row: { id: crypto.randomUUID(), course_id: c.row.id, title: l.title, position: li + 1 },
      keys: l.lessons,
    })),
  )
  must(await client.from('lectures').insert(lectureRows.map((l) => l.row)), 'lectures')

  const placements = lectureRows.flatMap(({ row: l, keys }) =>
    keys.map((key, i) => {
      const lessonId = idOf.get(key)
      if (!lessonId) throw new Error(`lecture "${l.title}": no lesson with key ${key}`)
      return { lecture_id: l.id, course_id: l.course_id, lesson_id: lessonId, position: i + 1 }
    }),
  )
  must(await client.from('lecture_lessons').insert(placements), 'placements')
  // A hidden course goes from draft straight to unpublished: it is never published.
  for (const [status, list] of [
    ['published', courses.filter((c) => c.status !== 'unpublished')],
    ['unpublished', courses.filter((c) => c.status === 'unpublished')],
  ] as const) {
    if (list.length > 0)
      must(
        // react-doctor-disable-next-line react-doctor/async-await-in-loop -- two writes, in order
        await client
          .from('courses')
          .update({ status })
          .in(
            'id',
            list.map((c) => c.row.id),
          ),
        `${status} courses`,
      )
  }
}
