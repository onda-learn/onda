import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { beforeAll, describe, expect, it } from 'vitest'
import { seed, seedAccounts } from '../seed.ts'
import { videoUrl } from '@/server/privileged/lesson-videos'
import { seedContent } from '../seed-content.ts'
import { courses, lessons, SEED_COVER_FILE_ID } from '../seed-data/content.ts'
import { courseCoverUrl } from '@/server/privileged/course-covers'
import { newCaller, service } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

const stack = localStack()
const signIn = async (a: { email: string; password: string }): Promise<SupabaseClient> => {
  const client = createClient(stack.url, stack.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { error } = await client.auth.signInWithPassword(a)
  if (error) throw new Error(`signIn ${a.email}: ${error.message}`)
  return client
}

type Activity = {
  kind: string
  position: number
  content: Record<string, unknown>
  transcript: { start: number; text: string }[] | null
  quiz_questions: { position: number; content: { choices: unknown[] } }[]
}
type LessonRow = {
  id: string
  title: string
  status: string
  content_language: string
  published_at: string | null
  published_by: string | null
  lesson_activities: Activity[]
}

let member: SupabaseClient
let admin: SupabaseClient
let adminId: string
// The lessons that a member reads: not those whose only course is unpublished.
const hiddenKeys = courses
  .filter((c) => c.status === 'unpublished')
  .flatMap((c) => c.lectures.flatMap((l) => l.lessons))
const titleOf = (status: 'published' | 'draft', inCourse?: boolean) =>
  lessons
    .filter(
      (l) =>
        l.status === status &&
        !hiddenKeys.includes(l.key) &&
        (inCourse === undefined ||
          courses.some((c) => c.lectures.some((lec) => lec.lessons.includes(l.key))) === inCourse),
    )
    .map((l) => l.title)

const readLessons = (client: SupabaseClient, titles: string[]) =>
  client
    .from('lessons')
    .select(
      'id, title, status, content_language, published_at, published_by, lesson_activities(kind, position, content, transcript, quiz_questions(position, content))',
    )
    .in('title', titles)
    .then((r) => {
      if (r.error) throw new Error(r.error.message)
      return r.data as unknown as LessonRow[]
    })

beforeAll(async () => {
  const ids = await seed()
  adminId = ids.admin
  ;[member, admin] = await Promise.all([signIn(seedAccounts.member), signIn(seedAccounts.admin)])
})

describe('seeded lessons', () => {
  it('shows a member the published lessons as Video, Quiz, Video, Quiz', async () => {
    const rows = await readLessons(member, titleOf('published'))
    expect(rows).toHaveLength(titleOf('published').length)
    for (const l of rows) {
      expect(l.status).toBe('published')
      expect(l.content_language).toBe(lessons.find((x) => x.title === l.title)!.contentLanguage)
      expect(l.published_at).not.toBeNull()
      expect(l.published_by).toBe(adminId)
    }
    const first = courses[0]!.lectures.flatMap((l) => l.lessons).map((k) => lessons.find((x) => x.key === k)!.title)
    const inCourse = rows.filter((l) => first.includes(l.title))
    expect(inCourse).toHaveLength(2)
    for (const l of inCourse) {
      const acts = [...l.lesson_activities].sort((x, y) => x.position - y.position)
      expect(acts.map((a) => a.kind)).toEqual(['video', 'quiz', 'video', 'quiz'])
      expect(acts[0]?.content).toMatchObject({ source: 'link', provider: 'youtube' })
      expect(acts[1]?.quiz_questions.length).toBeGreaterThan(0)
      expect(acts[1]?.quiz_questions[0]?.content.choices.length).toBeGreaterThanOrEqual(2)
    }
  })

  it('shows a member one lesson of Slides then a Quiz, in Vietnamese, with every layout (E11-REQ-8, E11-REQ-60)', async () => {
    const rows = (await readLessons(member, titleOf('published'))).filter(
      (l) => l.lesson_activities.some((a) => a.kind === 'slides') && l.content_language === 'vi',
    )
    expect(rows).toHaveLength(1)
    const acts = [...rows[0]!.lesson_activities].sort((x, y) => x.position - y.position)
    expect(acts.map((a) => a.kind)).toEqual(['slides', 'quiz'])
    expect(rows[0]!.content_language).toBe('vi')
    const layouts = (acts[0]!.content as { slides: { layout: string }[] }).slides.map((s) => s.layout)
    expect([...layouts].sort()).toEqual(['comparison', 'image', 'points', 'quote', 'steps', 'title'])
    expect(acts[1]!.quiz_questions.length).toBeGreaterThan(0)
  })

  it('keeps the answer keys from a member and shows them to an admin', async () => {
    const ids = (await readLessons(member, titleOf('published'))).map((l) => l.id)
    const asMember = await member.from('quiz_question_keys').select().in('lesson_id', ids)
    expect(asMember.data ?? []).toEqual([])
    const asAdmin = await admin.from('quiz_question_keys').select().in('lesson_id', ids)
    expect(asAdmin.data?.length).toBeGreaterThan(0)
  })

  it('hides the draft from a member and shows it to an admin', async () => {
    const draft = titleOf('draft')
    expect(draft).toHaveLength(1)
    expect(await readLessons(member, draft)).toEqual([])
    const rows = await readLessons(admin, draft)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ status: 'draft', published_at: null, published_by: null })
  })
})

describe('seeded transcripts', () => {
  it('gives sample Videos passages with rising times, and no Quiz one', async () => {
    const rows = await readLessons(
      admin,
      lessons.map((l) => l.title),
    )
    expect(rows).toHaveLength(lessons.length)
    const activities = rows.flatMap((l) => l.lesson_activities)
    expect(activities.filter((a) => a.kind === 'video').length).toBeGreaterThan(0)
    for (const a of activities) {
      if (a.kind === 'quiz') {
        expect(a.transcript).toBeNull()
        continue
      }
      if (a.transcript === null) continue
      expect(a.transcript.length).toBeGreaterThan(1)
      const starts = a.transcript.map((p) => p.start)
      expect(starts).toEqual([...starts].sort((x, y) => x - y))
      expect(new Set(starts).size).toBe(starts.length)
    }
  })

  it('shows a member the transcript of a published lesson', async () => {
    const rows = await readLessons(member, titleOf('published'))
    for (const a of rows
      .flatMap((l) => l.lesson_activities)
      .filter((x) => x.kind === 'video' && x.content.source === 'link'))
      expect(a.transcript?.length).toBeGreaterThan(1)
  })
})

describe('seeded captions', () => {
  it('gives a member the added languages of a published Video, and only those the seed names', async () => {
    const ids = (await readLessons(member, titleOf('published'))).map((l) => l.id)
    const { data, error } = await member.from('lesson_captions').select('language, passages').in('lesson_id', ids)
    expect(error).toBeNull()
    const named = lessons
      .filter((l) => l.status === 'published')
      .flatMap((l) =>
        l.activities.flatMap((a) => (a.kind === 'video' && 'url' in a ? Object.keys(a.captions ?? {}) : [])),
      )
    expect(named).not.toEqual([])
    expect(data?.map((d) => d.language).sort()).toEqual(named.sort())
    for (const d of data ?? []) expect((d.passages as unknown[]).length).toBeGreaterThan(1)
  })
})

describe('seeded flashcards (E09-REQ-9)', () => {
  it('gives at least two lessons flashcards and at least one none, and shows a member those of a published lesson', async () => {
    const withCards = lessons.filter((l) => (l.flashcards?.length ?? 0) > 0)
    expect(withCards.length).toBeGreaterThanOrEqual(2)
    expect(lessons.filter((l) => !l.flashcards?.length).length).toBeGreaterThanOrEqual(1)
    const rows = await readLessons(member, titleOf('published'))
    for (const l of lessons.filter((x) => x.status === 'published' && !hiddenKeys.includes(x.key))) {
      const id = rows.find((r) => r.title === l.title)!.id
      const { data } = await member
        .from('lesson_flashcards')
        .select('position, front, back')
        .eq('lesson_id', id)
        .order('position')
      expect(data).toEqual((l.flashcards ?? []).map((f, i) => ({ position: i + 1, front: f.front, back: f.back })))
    }
  })
})

describe('seeded course', () => {
  it('shows a member the published course with its lectures and placements in order', async () => {
    const { data, error } = await member
      .from('courses')
      .select(
        'title, theme, status, published_at, lectures(position, title, lecture_lessons(position, lessons(title)))',
      )
      .eq('title', courses[0]!.title)
      .single()
    expect(error).toBeNull()
    const course = data as unknown as {
      theme: string
      status: string
      published_at: string | null
      lectures: {
        position: number
        title: string
        lecture_lessons: { position: number; lessons: { title: string } }[]
      }[]
    }
    expect(course.status).toBe('published')
    expect(course.theme).toBe(courses[0]!.theme)
    expect(course.published_at).not.toBeNull()
    const lectures = [...course.lectures].sort((a, b) => a.position - b.position)
    const expected = courses[0]!.lectures.map((lec) => lec.lessons.map((k) => lessons.find((l) => l.key === k)!.title))
    expect(
      lectures.map((l) => l.lecture_lessons.sort((a, b) => a.position - b.position).map((p) => p.lessons.title)),
    ).toEqual(expected)
    expect(expected).toHaveLength(2)
  })

  it('shows the member who is added the invited course and its lesson, and no other member', async () => {
    const invited = courses.find((c) => c.audience === 'invited')!
    const titleOfCourse = invited.title
    const lesson = lessons.find((l) => l.key === invited.lectures[0]!.lessons[0])!.title
    for (const c of [member, admin]) {
      expect((await c.from('courses').select('id').eq('title', titleOfCourse)).data).toHaveLength(1)
      expect(await readLessons(c, [lesson])).toHaveLength(1)
    }
    const { client: stranger } = await newCaller()
    expect((await stranger.from('courses').select('id').eq('title', titleOfCourse)).data).toEqual([])
    expect(await readLessons(stranger, [lesson])).toEqual([])
  })

  it('hides the unpublished course and its lesson from a member, and shows them to an admin', async () => {
    const hidden = courses.find((c) => c.status === 'unpublished')!
    const lesson = lessons.find((l) => l.key === hidden.lectures[0]!.lessons[0])!.title
    expect((await member.from('courses').select('id').eq('title', hidden.title)).data).toEqual([])
    expect(await readLessons(member, [lesson])).toEqual([])
    expect((await admin.from('courses').select('status, published_at').eq('title', hidden.title)).data).toEqual([
      { status: 'unpublished', published_at: null },
    ])
    expect(await readLessons(admin, [lesson])).toHaveLength(1)
  })

  it('gives the first course a cover that the server signs for a member', async () => {
    const { data } = await member.from('courses').select('id, cover_file_id').eq('title', courses[0]!.title).single()
    expect(data?.cover_file_id).toBe(SEED_COVER_FILE_ID)
    const url = await courseCoverUrl({ member, service }, (await member.auth.getUser()).data.user!.id, data!.id)
    expect(url.success && url.data).toBeTruthy()
  })
})

describe('seedContent', () => {
  it('stops on a lesson that breaks a rule, names the rule and inserts no lesson', async () => {
    const tag = crypto.randomUUID()
    const good = { ...lessons[0]!, key: `good-${tag}`, title: `Good ${tag}` }
    const broken = { ...lessons[0]!, key: `broken-${tag}`, title: `Broken ${tag}`, goal: '' }
    await expect(seedContent(service, adminId, { lessons: [good, broken], courses: [] })).rejects.toThrow(/lesson_goal/)
    const { data } = await service.from('lessons').select('id').in('title', [good.title, broken.title])
    expect(data).toEqual([])
  })

  it('does not load twice', async () => {
    const count = () =>
      service
        .from('lessons')
        .select('id', { count: 'exact', head: true })
        .in(
          'title',
          lessons.map((l) => l.title),
        )
    const before = await count()
    await seedContent(service, adminId, { lessons, courses })
    expect((await count()).count).toBe(before.count)
    expect(before.count).toBe(lessons.length)
  })
})

describe('seeded uploaded video', () => {
  it('plays from a signed link for a member, from the sample file in private storage', async () => {
    const [row] = await readLessons(member, ['Uploaded video sample'])
    const { data: activity } = await member
      .from('lesson_activities')
      .select('id')
      .eq('lesson_id', row!.id)
      .eq('kind', 'video')
      .single()
    const url = await videoUrl({ member, service }, (await member.auth.getUser()).data.user!.id, activity!.id)
    expect(url.success).toBe(true)
    const res = await fetch(url.success ? url.data : '')
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('video/mp4')
  })
})
