import { describe, expect, it } from 'vitest'
import { buildOceanView } from '@/features/ocean/services/build-ocean-view'
import type { OceanFacts } from '@/server/privileged/ocean-reads'

const day = (d: number) => `2026-01-${String(d).padStart(2, '0')}T10:00:00Z`
const facts = (lessons: { id: string; day: number; title: string | null }[]): OceanFacts => ({
  completions: lessons.map((l) => ({ lessonId: l.id, activityId: `${l.id}-1`, at: day(l.day) })),
  attempts: [],
  activityCounts: Object.fromEntries(lessons.map((l) => [l.id, 1])),
  titles: Object.fromEntries(lessons.map((l) => [l.id, l.title])),
})
const view = (f: OceanFacts, now: string) => buildOceanView(f, 'UTC', now)

describe('buildOceanView', () => {
  it('is empty with no completed lesson (E06-REQ-03.4)', () => {
    expect(view(facts([]), day(1))).toMatchObject({ state: 'empty', corals: [], latest: null, stars: 0, streak: 0 })
  })

  it('names the latest lesson in the change sentence (E06-REQ-03.2)', () => {
    const v = view(facts([{ id: 'a', day: 1, title: 'First' }, { id: 'b', day: 2, title: 'Second' }]), day(2))
    expect(v).toMatchObject({ state: 'growing', streak: 2, stars: 2 + 6 })
    expect(v.latest).toEqual({ title: 'Second' })
    expect(v.corals).toHaveLength(2)
  })

  it('keeps the coral of a removed lesson and names no lesson for it', () => {
    const v = view(facts([{ id: 'a', day: 1, title: null }]), day(1))
    expect(v.corals).toHaveLength(1)
    expect(v.latest).toEqual({ title: null })
  })

  it('welcomes the member back after a break and takes nothing away (E06-REQ-02.5, 03.4)', () => {
    const f = facts([{ id: 'a', day: 1, title: 'First' }])
    const v = view(f, day(20))
    expect(v).toMatchObject({ state: 'returning', streak: 0, stars: 4 })
    expect(v.corals).toHaveLength(1)
  })

  // E06-REQ-08.2
  it('carries the last learning day and today for the greeting', () => {
    const v = view(facts([{ id: 'a', day: 1, title: 'First' }]), day(3))
    expect(v.today - v.lastDay!).toBe(2)
    expect(view(facts([]), day(3)).lastDay).toBeNull()
  })

  it('gives the same lessons the same reef (E06-REQ-03.1)', () => {
    const f = facts(Array.from({ length: 10 }, (_, i) => ({ id: `lesson-${i}`, day: i + 1, title: `T${i}` })))
    expect(view(f, day(10)).corals).toEqual(view(f, day(11)).corals)
    expect(view(f, day(10)).corals.map((c) => c.lessonId)).toEqual(Array.from({ length: 10 }, (_, i) => `lesson-${i}`))
  })

  it('draws only artwork that exists', () => {
    const f = facts(Array.from({ length: 30 }, (_, i) => ({ id: crypto.randomUUID(), day: (i % 28) + 1, title: 'x' })))
    const arts = new Set(view(f, day(28)).corals.map((c) => c.art))
    for (const art of arts) expect(art).toMatch(/^\/my-ocean\/(coral-[1-4]|branch|plate|fan|kelp|tube)\.svg$/)
    expect(arts.size).toBeGreaterThan(3)
  })
})
