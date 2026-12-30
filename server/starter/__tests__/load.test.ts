import { spawnSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { prepareContent } from '@/server/content/load-content'
import { pickLanguages, readStarterCourse } from '../load'

describe('pickLanguages', () => {
  it('takes the default language without an argument', () => {
    expect(pickLanguages([], 'en')).toEqual(['en'])
    expect(pickLanguages([], 'vi')).toEqual(['vi'])
  })

  it('takes the named languages, each once', () => {
    expect(pickLanguages(['en'], 'vi')).toEqual(['en'])
    expect(pickLanguages(['vi', 'en', 'vi'], 'en')).toEqual(['vi', 'en'])
  })

  it('refuses any other argument', () => {
    expect(() => pickLanguages(['en', 'fr'], 'vi')).toThrow(/"fr".*vi, en/)
  })

  it('makes the command exit non-zero', () => {
    const run = spawnSync('node', ['server/starter/main.ts', 'fr'], { encoding: 'utf8' })
    expect(run.status).toBe(1)
    expect(run.stderr).toContain('starter: "fr"')
  })
})

describe.each(['en', 'vi'] as const)('the %s starter course', (language) => {
  const content = readStarterCourse(language)
  const lectures = content.courses[0]!.lectures

  it('holds three lectures of 4, 3 and 4 lessons, in order', () => {
    expect(content.courses).toHaveLength(1)
    expect(lectures.map((l) => l.title)).toEqual(
      language === 'en'
        ? ['Why Onda', 'Learning with Onda', 'Meet Mây']
        : ['Vì sao có Onda', 'Học cùng Onda', 'Gặp Mây'],
    )
    expect(lectures.map((l) => l.lessons.length)).toEqual([4, 3, 4])
    expect(lectures.flatMap((l) => l.lessons)).toEqual(content.lessons.map((l) => l.key))
    expect(content.lessons.map((l) => l.key.slice(0, 2))).toEqual([
      'a1',
      'a2',
      'a3',
      'a4',
      'b1',
      'b2',
      'b3',
      'c1',
      'c2',
      'c3',
      'c4',
    ])
  })

  it('passes the publication rules, with a transcript and captions in the other language', () => {
    const prepared = prepareContent(content, crypto.randomUUID())
    expect(prepared.courses[0]!.row).toMatchObject({
      theme: 'islands',
      is_featured: true,
      cover_preset: language === 'vi' ? 'palm' : 'falls',
    })
    expect(prepared.lessons).toHaveLength(11)
    for (const l of prepared.lessons) {
      expect(l.lesson).toMatchObject({ contentLanguage: language, status: 'published' })
      expect(l.activities.filter((a) => a.kind === 'video').map((a) => Array.isArray(a.transcript))).toEqual([true])
      expect(l.captions.map((c) => c.language)).toEqual([language === 'en' ? 'vi' : 'en'])
      expect(l.questions).toHaveLength(3)
      expect(l.flashcards.length).toBeGreaterThan(0)
      expect(l.references.length).toBeGreaterThan(0)
      expect(l.references.length).toBeLessThanOrEqual(5)
      for (const a of l.activities) {
        expect(a.title, `${l.lesson.key} ${a.kind}`).toMatch(/^.{1,80}$/)
        expect(a.description, `${l.lesson.key} ${a.kind}`).toMatch(/^.{1,200}$/)
      }
    }
  })
})

it('supplies explicit defaults for courses in a batch insert', () => {
  const course = { title: 'Example', theme: 'space' as const, description: '', lectures: [] }
  const batch = prepareContent(
    { lessons: [], courses: [course, { ...course, title: 'Second', is_featured: true }] },
    crypto.randomUUID(),
  )
  expect(batch.courses.map((c) => c.row)).toMatchObject([
    { is_featured: false, cover_preset: null },
    { is_featured: true, cover_preset: null },
  ])
})

it('refuses invalid lesson references before writing', () => {
  const baseLesson = readStarterCourse('en').lessons[0]!
  const withRefs = (references: { title: string; text: string }[]) =>
    prepareContent({ lessons: [{ ...baseLesson, references }], courses: [] }, crypto.randomUUID())

  expect(() => withRefs(Array.from({ length: 6 }, (_, i) => ({ title: `R${i + 1}`, text: 'Body' })))).toThrow(
    /at most 5 references/,
  )
  expect(() => withRefs([{ title: '', text: 'Body' }])).toThrow(/title must be 1 to 120/)
  expect(() => withRefs([{ title: 'Title', text: '' }])).toThrow(/text must be 1 to 30,000/)
})
