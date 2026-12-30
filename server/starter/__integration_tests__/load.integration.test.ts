import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { SeedContent } from '@/server/content/types'
import type { Locale } from '@/server/i18n/resolve-locale'
import { newCaller, service } from '@/tests/support/onda-db'
import { loadStarter, readStarterCourse } from '../load'

// The stack is shared and may hold the real courses, so the titles carry a tag.
const tag = crypto.randomUUID().slice(0, 8)
const tagged = (language: Locale): SeedContent => {
  const { lessons, courses } = readStarterCourse(language)
  return {
    lessons: lessons.map((l) => ({ ...l, title: `${l.title} ${tag}` })),
    courses: courses.map((c) => ({ ...c, title: `${c.title} ${tag}` })),
  }
}
const titles = (language: Locale) => tagged(language).lessons.map((l) => l.title)
const load = async (languages: Locale[], read = tagged, client = service) => {
  const lines: string[] = []
  await loadStarter(client, languages, (line) => lines.push(line), read)
  return lines
}
const count = async (table: 'lessons' | 'courses', of: string[]) =>
  (await service.from(table).select('id', { count: 'exact', head: true }).in('title', of)).count
const courseTitles = () => [...tagged('en').courses, ...tagged('vi').courses].map((c) => c.title)

beforeAll(async () => {
  await newCaller({ is_admin: true })
})

// The developer's app reads this database, so the tagged rows are hidden again.
afterAll(async () => {
  await service.from('courses').update({ is_deleted: true }).like('title', `%${tag}`)
  await service.from('lessons').update({ is_deleted: true }).like('title', `%${tag}`)
})

type Course = {
  status: string
  lectures: {
    title: string
    position: number
    lecture_lessons: {
      position: number
      lessons: {
        title: string
        status: string
        published_by: string
        lesson_activities: {
          kind: string
          transcript: unknown[] | null
          lesson_captions: { language: string }[]
          quiz_questions: unknown[]
        }[]
        lesson_flashcards: unknown[]
        lesson_sources: { kind: string; content: { title?: string; text?: string; position?: number } }[]
      }
    }[]
  }[]
}

describe('loadStarter', () => {
  it('refuses without an admin and writes nothing', async () => {
    // RLS shows a plain member only their own row, so this caller sees an installation with no admin.
    const { client } = await newCaller()
    await expect(load(['vi'], tagged, client)).rejects.toThrow(/no admin.*install-onda/)
    expect(await count('courses', courseTitles())).toBe(0)
    expect(await count('lessons', titles('vi'))).toBe(0)
  })

  it('marks what it wrote as deleted when a load fails midway, and says so', async () => {
    const broken = (language: Locale) => {
      const content = tagged(language)
      content.lessons[0]!.flashcards = [{ front: 'x'.repeat(201), back: 'y' }]
      return content
    }
    await expect(load(['vi'], broken)).rejects.toThrow(/flashcards.*marked deleted: 1 course and 11 lessons/s)
    const left = async (table: 'lessons' | 'courses', of: string[]) =>
      (await service.from(table).select('id').in('title', of).eq('is_deleted', false)).data
    expect(await left('courses', courseTitles())).toEqual([])
    expect(await left('lessons', titles('vi'))).toEqual([])
  })

  it('loads one course, then skips it, then loads the other language beside it', async () => {
    const first = await load(['vi'])
    expect(first).toEqual([
      expect.stringMatching(/^publishing as /),
      expect.stringMatching(/loaded .*3 lectures, 11 lessons/),
    ])

    const { data: admins } = await service
      .from('members')
      .select('id')
      .eq('is_admin', true)
      .eq('status', 'active')
      .eq('is_deleted', false)
      .order('created_at')
      .limit(1)
    const { data, error } = await service
      .from('courses')
      .select(
        'status, lectures(title, position, lecture_lessons(position, lessons(title, status, published_by, lesson_activities(kind, transcript, lesson_captions(language), quiz_questions(id)), lesson_flashcards(id), lesson_sources(kind, content))))',
      )
      .eq('title', tagged('vi').courses[0]!.title)
      .eq('is_deleted', false)
    expect(error).toBeNull()
    const found = data as unknown as Course[]
    expect(found).toHaveLength(1)
    expect(found[0]!.status).toBe('published')
    const lectures = found[0]!.lectures.sort((a, b) => a.position - b.position)
    expect(lectures.map((l) => l.lecture_lessons.length)).toEqual([4, 3, 4])
    const lessons = lectures.flatMap((l) =>
      l.lecture_lessons.sort((a, b) => a.position - b.position).map((p) => p.lessons),
    )
    expect(lessons.map((l) => l.title)).toEqual(titles('vi'))
    for (const l of lessons) {
      expect(l).toMatchObject({ status: 'published', published_by: admins![0]!.id })
      const video = l.lesson_activities.find((a) => a.kind === 'video')!
      expect(video.transcript!.length).toBeGreaterThan(1)
      expect(video.lesson_captions).toEqual([{ language: 'en' }])
      expect(l.lesson_activities.find((a) => a.kind === 'quiz')!.quiz_questions).toHaveLength(3)
      expect(l.lesson_flashcards.length).toBeGreaterThan(0)
      const refs = l.lesson_sources.filter((s) => s.kind === 'reference')
      expect(refs.length).toBeGreaterThan(0)
      expect(refs[0]!.content).toMatchObject({
        title: expect.any(String),
        text: expect.any(String),
        position: 1,
      })
    }

    // The course is for everyone: a member who was never added to it reads all of it.
    const { client: reader } = await newCaller()
    const courseId = (
      await service
        .from('courses')
        .select('id, audience')
        .eq('title', tagged('vi').courses[0]!.title)
        .eq('is_deleted', false)
        .single()
    ).data!
    expect(courseId.audience).toBe('everyone')
    expect((await reader.from('courses').select('id').eq('id', courseId.id)).data).toHaveLength(1)
    expect((await reader.from('lectures').select('id').eq('course_id', courseId.id)).data).toHaveLength(3)
    expect((await reader.from('lecture_lessons').select('id').eq('course_id', courseId.id)).data).toHaveLength(11)
    expect(
      (await reader.from('lessons').select('id').in('title', titles('vi')).eq('is_deleted', false)).data,
    ).toHaveLength(11)

    expect((await load(['vi']))[1]).toMatch(/skipped/)
    // An unpublished course still counts as loaded: no second copy.
    await service.from('courses').update({ status: 'unpublished' }).eq('id', courseId.id)
    expect((await load(['vi']))[1]).toMatch(/skipped .*unpublished/)
    await service.from('courses').update({ status: 'published' }).eq('id', courseId.id)
    expect(await count('lessons', titles('vi'))).toBe(22) // 11 live, 11 from the failed load

    const both = await load(['vi', 'en'])
    expect(both.slice(1)).toEqual([
      expect.stringMatching(/skipped/),
      expect.stringMatching(/loaded .*3 lectures, 11 lessons/),
    ])
    expect(await count('lessons', titles('en'))).toBe(11)
  })
})
