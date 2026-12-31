import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextIntlClientProvider } from 'next-intl'
import { beforeEach, expect, it, vi } from 'vitest'
import type { Course, LessonListItem } from '@/features/learning/components/lesson-list'
import { nextOf } from '@/features/learning/services/choose-keep-learning'
import en from '@/messages/en.json'
import Page from '../page'

const reads = vi.hoisted(() => ({
  openLesson: vi.fn(),
  lessonContext: vi.fn(),
  getCompletion: vi.fn(),
  getTreasures: vi.fn(),
}))
vi.mock('@/features/learning/services/open-lesson', () => ({ openLesson: reads.openLesson }))
vi.mock('@/features/learning/services/learner-courses', () => ({ lessonContext: reads.lessonContext }))
vi.mock('@/features/ocean/services/ocean-reads', () => ({ getCompletion: reads.getCompletion }))
vi.mock('@/features/ocean/services/treasure-reads', () => ({ getTreasures: reads.getTreasures }))
vi.mock('@/features/companion/services/may-for-lesson', () => ({ mayForLesson: async () => null }))
vi.mock('@/features/companion/components/lesson-may', () => ({ LessonMay: () => null }))
vi.mock('@/features/companion/components/may-provider', () => ({ MayProvider: () => null }))
vi.mock('@/features/learning/components/lesson-failure', () => ({ lessonFailure: () => null }))
vi.mock('@/features/access/components/member-page', () => ({
  memberPage: (render: (member: object) => unknown) => render({ client: {}, memberId: 'me' }),
}))
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`)
  },
}))
vi.mock('next-intl/server', async () => {
  const { createTranslator } = await import('next-intl')
  return {
    getTranslations: async (namespace: 'summary' | 'draft') =>
      createTranslator({ locale: 'en', messages: en, namespace }),
  }
})

const item = (id: string, done: boolean): LessonListItem => ({
  id,
  title: `Title ${id}`,
  activityCount: 2,
  completed: done ? 2 : 0,
  href: `/lessons/${id}`,
  done,
})
const course: Course = {
  id: 'c1',
  title: 'Course one',
  theme: 'space',
  lectures: [{ id: 'lec', title: 'Lecture', lessons: [item('a', true), item('b', false)] }],
  done: 1,
  total: 2,
  href: '/courses/c1',
}
const opened = (over: object = {}) => ({
  success: true,
  data: { id: 'a', title: 'Title a', preview: false, activities: [{ id: '1' }], completed: ['1'], ...over },
})
const failed = { success: false, error: 'unavailable' }

beforeEach(() => {
  vi.clearAllMocks()
  reads.getTreasures.mockResolvedValue({ success: true, data: [] })
  reads.openLesson.mockResolvedValue(opened())
  reads.lessonContext.mockResolvedValue({
    success: true,
    data: nextOf({ courses: [course], otherLessons: [] }, 'a'),
  })
  reads.getCompletion.mockResolvedValue({
    success: true,
    data: { rewards: { daily: 1, lesson: 3, bonus: null }, finished: ['a'] },
  })
})

async function show() {
  const children = await Page({ params: Promise.resolve({ lessonId: 'A' }) })
  return renderToStaticMarkup(
    // eslint-disable-next-line react/no-children-prop -- the provider requires children in its props
    createElement(NextIntlClientProvider, { locale: 'en', timeZone: 'UTC', messages: en, children }),
  )
}
const primary = (html: string) => html.match(/<a[^>]*bg-primary[^>]*>/)?.[0] ?? ''

it('leads to the next lesson and names the finished one to the map and to My Ocean', async () => {
  const html = await show()
  expect(primary(html)).toContain('href="/lessons/b"')
  expect(html).toContain('href="/courses/c1?from=a"')
  expect(html).toContain('href="/ocean?new=a"')
  expect(html).toContain(`>${en.summary.later}</a>`)
  expect(html).toMatch(new RegExp(`href="/lessons/a/1"[^>]*>${en.summary.again}</a>`))
})

it('announces the course that this lesson finished and leads with its quiz', async () => {
  const finished = {
    ...course,
    hasFinalQuiz: true,
    done: 2,
    lectures: [{ id: 'lec', title: 'Lecture', lessons: [item('a', true), item('b', true)] }],
  }
  reads.lessonContext.mockResolvedValue({
    success: true,
    data: nextOf({ courses: [finished], otherLessons: [] }, 'a'),
  })
  const html = await show()
  expect(html).toContain(en.summary.courseHeadline.replace('{title}', 'Course one'))
  expect(primary(html)).toContain('href="/courses/c1/quiz"')
})

const finishedCourse = (hasFinalQuiz: boolean) => ({
  success: true,
  data: nextOf(
    {
      courses: [
        {
          ...course,
          hasFinalQuiz,
          done: 2,
          lectures: [{ id: 'lec', title: 'Lecture', lessons: [item('a', true), item('b', true)] }],
        },
      ],
      otherLessons: [],
    },
    'a',
  ),
})
const waiting = { success: true, data: [{ id: 't1', course_id: 'c1', title: 'Course one', item: null }] }
const offer = en.courseTreasure.offer.replace('{title}', 'Course one')

it('leads to the chest of a finished course without a quiz, and offers it once', async () => {
  reads.lessonContext.mockResolvedValue(finishedCourse(false))
  reads.getTreasures.mockResolvedValue(waiting)
  const html = await show()
  expect(primary(html)).toContain('href="/ocean/treasures/t1"')
  expect(html.match(/\/ocean\/treasures\/t1/g)).toHaveLength(1)
  expect(html).toContain(`>${en.courseTreasure.open}</a>`)
  expect(html).toContain(`>${en.summary.later}</a>`)
})

it('offers the chest above My Ocean while the quiz leads', async () => {
  reads.lessonContext.mockResolvedValue(finishedCourse(true))
  reads.getTreasures.mockResolvedValue(waiting)
  const html = await show()
  expect(primary(html)).toContain('href="/courses/c1/quiz"')
  expect(html).toContain(offer)
  expect(html.indexOf('/ocean/treasures/t1')).toBeLessThan(html.indexOf('/ocean?new=a'))
})

it('leads Home and claims nothing when the lessons cannot be read', async () => {
  reads.lessonContext.mockResolvedValue(failed)
  const html = await show()
  expect(primary(html)).toContain('href="/"')
  expect(html).not.toContain('/courses/')
  expect(html).not.toContain(en.home.allDone)
  expect(html).toContain(en.summary.rewardLesson)
})

it('still leads to the next lesson when the rewards cannot be read', async () => {
  reads.getCompletion.mockResolvedValue(failed)
  const html = await show()
  expect(primary(html)).toContain('href="/lessons/b"')
  expect(html).not.toContain(en.summary.rewardsTitle)
  expect(html).not.toMatch(/\?(from|new)=/)
})

it('leads a preview Home, earns nothing and exits to the draft', async () => {
  reads.openLesson.mockResolvedValue(opened({ preview: true, isAuthor: true, completed: [] }))
  const html = await show()
  expect(primary(html)).toContain('href="/"')
  expect(html).toContain('href="/lessons/a/draft"')
  expect(html).not.toContain(en.summary.rewardsTitle)
  expect(reads.lessonContext).not.toHaveBeenCalled()
  expect(reads.getCompletion).not.toHaveBeenCalled()
  expect(reads.getTreasures).not.toHaveBeenCalled()
})

it('sends an unfinished lesson back to its open step', async () => {
  reads.openLesson.mockResolvedValue(opened({ activities: [{ id: '1' }, { id: '2' }] }))
  await expect(show()).rejects.toThrow('redirect /lessons/a/2?left=1')
})

it('opens with an optional step left, and never sends the learner back to one', async () => {
  const steps = [{ id: '1' }, { id: '2', isOptional: true }]
  reads.openLesson.mockResolvedValue(opened({ activities: steps }))
  await expect(show()).resolves.toContain('href="/lessons/b"')
  reads.openLesson.mockResolvedValue(opened({ activities: [...steps].reverse(), completed: [] }))
  await expect(show()).rejects.toThrow('redirect /lessons/a/2?left=1')
})

it('links to each unopened chest of the lesson and keeps the next step in the lead', async () => {
  reads.getTreasures.mockResolvedValue({
    success: true,
    data: [
      { id: 't1', course_id: 'c1', title: 'Course one', item: null },
      { id: 't2', course_id: 'c2', title: 'Course two', item: null },
      // Opened already, and a course the learner can no longer read.
      { id: 't3', title: 'Course three', item: 'compass' },
      { id: 't4', title: null, item: null },
    ],
  })
  const html = await show()
  expect(html.match(/\/ocean\/treasures\/t\d/g)).toEqual(['/ocean/treasures/t1', '/ocean/treasures/t2'])
  expect(html).toContain(en.courseTreasure.offer.replace('{title}', 'Course two'))
  expect(primary(html)).toContain('href="/lessons/b"')
  // The stored id, not the one in the address.
  expect(reads.getTreasures).toHaveBeenCalledWith({}, 'a')
})

it('leaves only the chest out when the treasures cannot be read', async () => {
  reads.getTreasures.mockResolvedValue(failed)
  const html = await show()
  expect(html).not.toContain('/ocean/treasures/')
  expect(primary(html)).toContain('href="/lessons/b"')
  expect(html).toContain(en.summary.rewardLesson)
})

it('sends an admin who previews a member’s update back to its review', async () => {
  reads.openLesson.mockResolvedValue(opened({ preview: true, isAuthor: false, completed: [] }))
  expect(await show()).toContain('href="/lessons/a/review"')
})
