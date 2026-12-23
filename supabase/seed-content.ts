import type { SupabaseClient } from '@supabase/supabase-js'
import { parseTranscript } from '../server/lessons/parse-transcript.ts'
import { readFileSync } from 'node:fs'
import { storeObject } from '../server/privileged/storage.ts'
import { slidesContentSchema } from '../server/lessons/lesson-content.ts'
import { classifyVideoUrl } from '../server/lessons/video-url.ts'
import { validateLessonForPublication, type LessonForPublication } from '../server/lessons/validate-lesson-for-publication.ts'
import { SEED_IMAGE_FILE_ID, SEED_VIDEO_FILE_ID } from './seed-data/content.ts'
import type { SeedContent, SeedLesson } from './seed-data/types.ts'

// The only file the seed lessons name. Its row is made after the lessons are checked.
const seedImageFact = { id: SEED_IMAGE_FILE_ID, purpose: 'slide_image', status: 'verified', is_deleted: false }

type Row = Record<string, unknown>

// A lesson as the tables hold it: parts with ids, and keys apart from questions.
function build(lesson: SeedLesson, adminId: string) {
  const id = crypto.randomUUID()
  const activities: Row[] = []
  const questions: Row[] = []
  const keys: Row[] = []
  const captions: Row[] = []
  const flashcards = (lesson.flashcards ?? []).map((f, i) => ({ id: crypto.randomUUID(), lesson_id: id, position: i + 1, front: f.front, back: f.back }))
  const forValidation: LessonForPublication = { title: lesson.title, goal: lesson.goal, activities: [], imageFiles: [seedImageFact] }

  lesson.activities.forEach((a, i) => {
    const activityId = crypto.randomUUID()
    const check: LessonForPublication['activities'][number] = { kind: a.kind, content: {}, questions: [] }
    let transcript: unknown
    if (a.kind === 'video' && 'upload' in a) {
      check.content = { source: 'upload' }
      check.file_id = SEED_VIDEO_FILE_ID
    } else if (a.kind === 'video') {
      const passagesOf = (text: string, what: string) => {
        const parsed = parseTranscript(text)
        if (!parsed.ok) throw new Error(`seed "${lesson.title}": ${what} ${parsed.reason}`)
        return parsed.passages
      }
      if (a.transcript !== undefined) transcript = passagesOf(a.transcript, 'transcript')
      for (const [language, text] of Object.entries(a.captions ?? {})) {
        captions.push({ activity_id: activityId, lesson_id: id, language, passages: passagesOf(text, `captions ${language}`) })
      }
      const found = classifyVideoUrl(a.url)
      // A rejected link still goes to the validator, which names the rule.
      check.content = { source: 'link', url: a.url, provider: found.ok ? found.provider : 'youtube' }
    } else if (a.kind === 'slides') {
      // The same schema the database mirrors, so a seed deck that breaks the shape fails here with its path.
      const content = { slides: a.slides.map((s) => ({ id: crypto.randomUUID(), ...s })) }
      const parsed = slidesContentSchema.safeParse(content)
      if (!parsed.success) throw new Error(`seed "${lesson.title}": slides ${parsed.error.message}`)
      check.content = content
    } else {
      a.questions.forEach((q, j) => {
        const choices = q.choices.map((c) => ({ id: crypto.randomUUID(), text: c.text, explanation: c.explanation, correct: c.correct === true }))
        const questionId = crypto.randomUUID()
        const content = { prompt: q.prompt, choices: choices.map(({ id: cid, text }) => ({ id: cid, text })) }
        const key = {
          correct_choice_id: choices.find((c) => c.correct)?.id ?? '',
          explanations: Object.fromEntries(choices.map((c) => [c.id, c.explanation])),
        }
        check.questions?.push({ content, key })
        questions.push({ id: questionId, activity_id: activityId, lesson_id: id, kind: 'single_choice', position: j + 1, content })
        keys.push({ question_id: questionId, lesson_id: id, key })
      })
    }
    forValidation.activities.push(check)
    activities.push({ id: activityId, lesson_id: id, kind: a.kind, position: i + 1, content: check.content, file_id: check.file_id ?? null, transcript: transcript ?? null })
  })

  const row = { id, title: lesson.title, goal: lesson.goal, content_language: lesson.contentLanguage, created_by: adminId }
  return { lesson, row, activities, questions, keys, captions, flashcards, forValidation }
}

const must = ({ error }: { error: { message: string } | null }, what: string) => {
  if (error) throw new Error(`seed ${what}: ${error.message}`)
}

// The sample image: a verified `slide_image` file with its object in storage.
async function seedImage(client: SupabaseClient, adminId: string) {
  const bytes = new Uint8Array(readFileSync(new URL('./seed-data/sample-slide.png', import.meta.url)))
  must(await client.from('files').upsert({ id: SEED_IMAGE_FILE_ID, purpose: 'slide_image', filename: 'sample-slide.png', media_type: 'image/png', size_bytes: bytes.length, status: 'verified', verified_at: new Date().toISOString(), created_by: adminId }, { ignoreDuplicates: true }), 'image row')
  const stored = await storeObject(client, { id: SEED_IMAGE_FILE_ID, purpose: 'slide_image' }, bytes, 'image/png', { replace: true })
  if (!stored.success) throw new Error(`seed image object: ${stored.error}`)
}

// The sample video: a verified `video` file with its object in private storage.
async function seedVideo(client: SupabaseClient, adminId: string) {
  const bytes = new Uint8Array(readFileSync(new URL('./seed-data/sample-video.mp4', import.meta.url)))
  must(await client.from('files').upsert({ id: SEED_VIDEO_FILE_ID, purpose: 'video', filename: 'sample-video.mp4', media_type: 'video/mp4', size_bytes: bytes.length, status: 'verified', verified_at: new Date().toISOString(), created_by: adminId }, { ignoreDuplicates: true }), 'video row')
  const stored = await storeObject(client, { id: SEED_VIDEO_FILE_ID, purpose: 'video' }, bytes, 'video/mp4', { replace: true })
  if (!stored.success) throw new Error(`seed video object: ${stored.error}`)
}

// Validates every lesson first, then loads lessons, parts and courses in batches.
export async function seedContent(client: SupabaseClient, adminId: string, content: SeedContent): Promise<void> {
  const built = content.lessons.map((l) => build(l, adminId))

  const broken = built.flatMap((b) =>
    validateLessonForPublication(b.forValidation).map((u) => `  "${b.lesson.title}": ${u.rule} at ${u.at}`),
  )
  if (broken.length > 0) throw new Error(`seed lessons break publication rules:\n${broken.join('\n')}`)

  const existing = await client.from('lessons').select('id').in('title', content.lessons.map((l) => l.title)).limit(1)
  must(existing, 'lookup')
  if (existing.data?.length) {
    console.log('Lessons already loaded; skipping content.')
    return
  }

  await seedImage(client, adminId)
  await seedVideo(client, adminId)
  must(await client.from('lessons').insert(built.map((b) => b.row)), 'lessons')
  must(await client.from('lesson_activities').insert(built.flatMap((b) => b.activities)), 'activities')
  must(await client.from('lesson_captions').insert(built.flatMap((b) => b.captions)), 'captions')
  must(await client.from('quiz_questions').insert(built.flatMap((b) => b.questions)), 'questions')
  must(await client.from('quiz_question_keys').insert(built.flatMap((b) => b.keys)), 'keys')
  must(await client.from('lesson_flashcards').insert(built.flatMap((b) => b.flashcards)), 'flashcards')

  // A published lesson refuses new parts, so it is published after its parts exist.
  const published = built.filter((b) => b.lesson.status === 'published').map((b) => b.row.id)
  must(
    await client.from('lessons').update({ status: 'published', published_at: new Date().toISOString(), published_by: adminId }).in('id', published),
    'publish',
  )

  const idOf = new Map(built.map((b) => [b.lesson.key, b.row.id as string]))
  const courseRows = content.courses.map((c) => ({ id: crypto.randomUUID(), title: c.title, theme: c.theme, description: c.description, status: 'published', created_by: adminId }))
  must(await client.from('courses').insert(courseRows), 'courses')

  const lectureRows = content.courses.flatMap((c, ci) =>
    c.lectures.map((l, li) => ({ row: { id: crypto.randomUUID(), course_id: courseRows[ci]!.id, title: l.title, position: li + 1 }, keys: l.lessons })),
  )
  must(await client.from('lectures').insert(lectureRows.map((l) => l.row)), 'lectures')

  const placements = lectureRows.flatMap(({ row: l, keys }) =>
    keys.map((key, i) => {
      const lessonId = idOf.get(key)
      if (!lessonId) throw new Error(`seed lecture "${l.title}": no lesson with key ${key}`)
      return { lecture_id: l.id, course_id: l.course_id, lesson_id: lessonId, position: i + 1 }
    }),
  )
  must(await client.from('lecture_lessons').insert(placements), 'placements')
}
