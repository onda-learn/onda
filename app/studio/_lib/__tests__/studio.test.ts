import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { screens } from '../../screens'
import { pickState } from '../pick-state'
import { studioEnabled } from '../studio-enabled'

describe('studio registry', () => {
  it('lists each screen once, each with states and a page', () => {
    const slugs = screens.map((s) => s.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const s of screens) {
      expect(s.states.length, s.slug).toBeGreaterThan(0)
      expect(existsSync(`app/studio/${s.slug}/page.tsx`), s.slug).toBe(true)
    }
  })

  it('covers every state pattern of EXPERIENCE.md', () => {
    const all = screens.flatMap((s) => s.states.map((st) => `${s.slug}:${st}`))
    for (const want of [
      'video:loading',
      'video:error',
      'access-lost:lost',
      'access-lost:account',
      'lesson-review:revoked',
      'quiz:checking',
      'quiz:offline',
      'quiz:save-failed',
      'review:empty',
      'course-treasure:closed',
      'course-treasure:opening',
      'course-treasure:revealed',
      'course-treasure:error',
      'course-treasure:saved',
    ])
      expect(all).toContain(want)
  })

  it('keeps the message groups that mocks use in both locale files', () => {
    for (const lang of ['en', 'vi']) {
      const m = JSON.parse(readFileSync(`messages/${lang}.json`, 'utf8'))
      for (const ns of [
        'signIn',
        'setPassword',
        'lessonList',
        'courseMap',
        'courseQuiz',
        'lesson',
        'quiz',
        'review',
        'summary',
        'accessLost',
        'accountLost',
        'privacy',
        'language',
      ])
        expect(Object.keys(m[ns] ?? {}).length, `${lang}.${ns}`).toBeGreaterThan(0)
    }
  })
})

describe('pickState', () => {
  const states = ['a', 'b'] as const
  it('returns a known state, else the first', () => {
    expect(pickState(states, 'b')).toBe('b')
    expect(pickState(states, 'zzz')).toBe('a')
    expect(pickState(states, undefined)).toBe('a')
    expect(pickState(states, ['b', 'a'])).toBe('b')
  })
})

describe('studioEnabled', () => {
  it('is off only in production', () => {
    expect(studioEnabled('production')).toBe(false)
    expect(studioEnabled('development')).toBe(true)
    expect(studioEnabled('test')).toBe(true)
    expect(studioEnabled(undefined)).toBe(true)
  })
})
