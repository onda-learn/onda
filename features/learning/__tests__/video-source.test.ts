import { describe, expect, it } from 'vitest'
import { isPlayable, mayRenew, watchedEnough } from '@/features/learning/services/video-source'

const signedUrl =
  'http://127.0.0.1:54321/storage/v1/object/sign/lesson-videos/5eed0000-0000-4000-8000-000000000002?token=abc'

describe('isPlayable', () => {
  it('refuses a typed link that the classifier refuses, and accepts the server signed link', () => {
    expect(isPlayable(signedUrl, false)).toBe(false)
    expect(isPlayable(signedUrl, true)).toBe(true)
  })
  it('accepts a typed link the classifier accepts, and nothing without a URL', () => {
    expect(isPlayable('https://www.youtube.com/watch?v=dQw4w9WgXcQ', false)).toBe(true)
    expect(isPlayable(null, true)).toBe(false)
    expect(isPlayable(null, false)).toBe(false)
  })
})

describe('mayRenew', () => {
  it('renews an uploaded video once, then fails; a link never renews', () => {
    expect(mayRenew(true, 0)).toBe(true)
    expect(mayRenew(true, 1)).toBe(false)
    expect(mayRenew(false, 0)).toBe(false)
  })
})

describe('watchedEnough', () => {
  it('counts a video at 90% of its length', () => {
    expect(watchedEnough(89.9, 100)).toBe(false)
    expect(watchedEnough(90, 100)).toBe(true)
  })
  it('never counts without a known length', () => {
    for (const duration of [undefined, Number.NaN, 0, Infinity]) expect(watchedEnough(1e9, duration)).toBe(false)
  })
})
