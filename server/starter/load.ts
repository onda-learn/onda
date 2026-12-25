import type { SupabaseClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'
import { insertContent, prepareContent } from '../content/load-content.ts'
import type { SeedContent, SeedCourse, SeedLesson } from '../content/types.ts'
import { isLocale, locales, type Locale } from '../i18n/resolve-locale.ts'

export function pickLanguages(args: string[], fallback: Locale): Locale[] {
  if (args.length === 0) return [fallback]
  return [...new Set(args)].map((a) => {
    if (!isLocale(a)) throw new Error(`"${a}" is not a language of the starter course. Use ${locales.join(', ')}.`)
    return a
  })
}

// One course and its lessons, from content/<language>. A lesson file names its transcript and caption files.
export function readStarterCourse(language: Locale): SeedContent {
  const dir = new URL(`./content/${language}/`, import.meta.url)
  const read = (path: string) => readFileSync(new URL(path, dir), 'utf8')
  const course = JSON.parse(read('course.json')) as SeedCourse
  const lessons = course.lectures.flatMap((lecture) =>
    lecture.lessons.map((key) => {
      const lesson = JSON.parse(read(`lessons/${key}/lesson.json`)) as SeedLesson
      const text = (file: string) => read(`lessons/${key}/${file}`)
      for (const a of lesson.activities) {
        if (a.kind !== 'video' || !('url' in a)) continue
        a.transcript &&= text(a.transcript)
        a.captions &&= Object.fromEntries(Object.entries(a.captions).map(([tag, file]) => [tag, text(file)]))
      }
      return lesson
    }),
  )
  return { lessons, courses: [course] }
}

// The admin who has been a member longest publishes the lessons.
async function firstAdmin(client: SupabaseClient) {
  const { data, error } = await client
    .from('members')
    .select('id, display_name')
    .eq('is_admin', true)
    .eq('status', 'active')
    .eq('is_deleted', false)
    .order('created_at')
    .limit(1)
    .maybeSingle()
  if (error) throw new Error(`admin lookup: ${error.message}`)
  if (!data)
    throw new Error(
      'no admin yet. Invite the first member and grant admin rights first: docs/operator-guide/install-onda.md, step 9.',
    )
  return data as { id: string; display_name: string | null }
}

// The API has no transaction over several tables, so a failed load hides what it wrote by soft delete (ADR-0017).
async function takeBack(client: SupabaseClient, prepared: ReturnType<typeof prepareContent>) {
  const ids = { courses: prepared.courses.map((c) => c.row.id), lessons: prepared.lessons.map((l) => l.row.id) }
  const hide = async (table: keyof typeof ids) => {
    const { data, error } = await client.from(table).update({ is_deleted: true }).in('id', ids[table]).select('id')
    if (error) throw new Error(error.message)
    return data.length
  }
  try {
    return `Written before the failure and now marked deleted: ${await hide('courses')} course and ${await hide('lessons')} lessons. Run the command again.`
  } catch (error) {
    return `It could not be marked deleted (${error instanceof Error ? error.message : error}). Check course ${ids.courses.join(', ')} and lessons ${ids.lessons.join(', ')}.`
  }
}

// Loads each language's course unless a course of that title is already there.
export async function loadStarter(
  client: SupabaseClient,
  languages: Locale[],
  log: (line: string) => void,
  read = readStarterCourse,
): Promise<void> {
  const admin = await firstAdmin(client)
  log(`publishing as ${admin.display_name ?? admin.id}`)
  // Every language is checked before the first write.
  const loads = languages.map((language) => ({ language, prepared: prepareContent(read(language), admin.id) }))

  for (const { language, prepared } of loads) {
    const course = prepared.courses[0]!
    const name = `"${course.title}" (${language})`
    // react-doctor-disable-next-line react-doctor/async-await-in-loop -- one course at a time, so the log and a failure name the course
    const found = await client
      .from('courses')
      .select('status')
      .eq('title', course.title)
      .eq('is_deleted', false)
      .limit(1)
    if (found.error) throw new Error(`course lookup: ${found.error.message}`)
    if (found.data.length > 0) {
      const status = found.data[0]!.status
      const draft =
        status === 'published' ? '' : ` It is ${status === 'draft' ? 'a draft' : 'unpublished'}: members do not see it.`
      log(`skipped ${name}: a course with this title is already there.${draft}`)
      continue
    }
    try {
      await insertContent(client, prepared)
    } catch (error) {
      throw new Error(
        `${name} failed: ${error instanceof Error ? error.message : error}\n${await takeBack(client, prepared)}`,
      )
    }
    log(`loaded ${name}: ${course.lectures.length} lectures, ${prepared.lessons.length} lessons`)
  }
}
