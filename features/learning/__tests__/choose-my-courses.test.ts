import { describe, expect, it } from 'vitest'
import type { Course } from '@/features/learning/components/lesson-list'
import { chooseFeatured, compareExplore, chooseMyCourses } from '@/features/learning/services/choose-my-courses'

// E13-REQ-32
const course = (id: string, done = 0, total = 2): Course => ({
  id,
  title: id,
  theme: 'space',
  lectures: [
    {
      id: `${id}-lec`,
      title: 'L',
      lessons: [
        { id: `${id}-1`, title: 'a', activityCount: 1, completed: 0, href: '', done: false },
        { id: `${id}-2`, title: 'b', activityCount: 1, completed: 0, href: '', done: false },
      ],
    },
  ],
  done,
  total,
  href: `/courses/${id}`,
})
const added = (id: string, at: string) => ({ course_id: id, created_at: at })
const ids = (r: Course[]) => r.map((c) => c.id)

describe('chooseMyCourses', () => {
  it('keeps added and started courses; leaves out untouched open ones and finished ones', () => {
    const all = [
      course('added'),
      course('started', 1),
      course('untouched'),
      course('finished', 2),
      course('addedFinished', 2),
    ]
    const learned = new Map([
      ['started-1', '2026-01-02T00:00:00Z'],
      ['finished-1', '2026-01-03T00:00:00Z'],
    ])
    expect(
      ids(
        chooseMyCourses(
          all,
          [added('added', '2026-01-01T00:00:00Z'), added('addedFinished', '2026-01-01T00:00:00Z')],
          learned,
        ),
      ),
    ).toEqual(['started', 'added'])
  })

  it('puts started courses first, the most recently learned on top', () => {
    const all = [course('a', 1), course('b', 1), course('c')]
    const learned = new Map([
      ['a-1', '2026-01-01T00:00:00Z'],
      ['b-2', '2026-02-01T00:00:00Z'],
    ])
    expect(ids(chooseMyCourses(all, [added('c', '2026-03-01T00:00:00Z')], learned))).toEqual(['b', 'a', 'c'])
  })

  it('orders courses not started by the newest addition', () => {
    const all = [course('old'), course('new')]
    expect(
      ids(
        chooseMyCourses(all, [added('old', '2026-01-01T00:00:00Z'), added('new', '2026-02-01T00:00:00Z')], new Map()),
      ),
    ).toEqual(['new', 'old'])
  })

  it('breaks ties by title and returns none when nothing applies', () => {
    const t = '2026-01-01T00:00:00Z'
    expect(ids(chooseMyCourses([course('b'), course('a')], [added('b', t), added('a', t)], new Map()))).toEqual([
      'a',
      'b',
    ])
    expect(
      ids(
        chooseMyCourses(
          [course('b', 1), course('a', 1)],
          [],
          new Map([
            ['b-1', t],
            ['a-2', t],
          ]),
        ),
      ),
    ).toEqual(['a', 'b'])
    expect(chooseMyCourses([course('x')], [], new Map())).toEqual([])
  })
})

it('excludes added courses before limiting Home and keeps all of Explore', () => {
  const all = Array.from({ length: 10 }, (_, i) => ({
    ...course(String(i)),
    featured: true,
    publishedAt: new Date(i * 1000).toISOString(),
  }))
  expect(ids(chooseFeatured(all, [all[9]!]))).toEqual(['8', '7', '6', '5', '4', '3', '2', '1'])
  expect(ids(all.sort(compareExplore))).toEqual(['9', '8', '7', '6', '5', '4', '3', '2', '1', '0'])
})

it('drops the boost after one activity even before the first stop is done', () => {
  const all = [
    { ...course('finished', 2), featured: true },
    { ...course('partial'), featured: true, started: true },
    { ...course('started', 1), publishedAt: '2026-01-01' },
    course('new'),
    { ...course('pick'), featured: true },
  ]
  expect(ids(all.sort(compareExplore))).toEqual(['pick', 'new', 'started', 'partial', 'finished'])
  expect(ids(chooseFeatured(all, []))).toEqual(['pick'])
})
