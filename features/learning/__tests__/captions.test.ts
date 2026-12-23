import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextIntlClientProvider } from 'next-intl'
import { afterEach, describe, expect, it, vi } from 'vitest'
import en from '@/messages/en.json'
import { captionAt, captionChoice, rememberCaptionChoice, trackToShow } from '@/features/learning/captions'
import { LessonCaptions } from '@/features/learning/components/lesson-captions'
import { LessonVideoView } from '@/features/learning/components/lesson-video-view'

const passages = [
  { start: 2, text: 'one' },
  { start: 6.5, text: 'two' },
  { start: 20, text: 'x'.repeat(90) },
]

describe('captionAt', () => {
  it('shows a passage from its start until the next one starts', () => {
    expect([1.9, 2, 6.4, 6.5, 19.9].map((s) => captionAt(passages, s)?.text)).toEqual([
      undefined,
      'one',
      'one',
      'two',
      'two',
    ])
  })

  it('shows the last passage for one second per 15 characters', () => {
    expect(captionAt(passages, 25.9)?.start).toBe(20)
    expect(captionAt(passages, 26)).toBeNull()
  })

  it('shows the last passage for at least 3 and at most 15 seconds', () => {
    const last = (text: string, s: number) => captionAt([{ start: 0, text }], s) !== null
    expect([last('hi', 2.9), last('hi', 3)]).toEqual([true, false])
    expect([last('x'.repeat(900), 14.9), last('x'.repeat(900), 15)]).toEqual([true, false])
  })

  it('shows nothing for an empty transcript or a time that is no number', () => {
    expect(captionAt([], 5)).toBeNull()
    expect(captionAt(passages, NaN)).toBeNull()
  })

  it('picks the same passage when the passages are out of order', () => {
    const mixed = [passages[2]!, passages[0]!, passages[1]!]
    for (const s of [0, 2, 6.5, 19, 21, 40]) expect(captionAt(mixed, s)).toBe(captionAt(passages, s))
  })
})

const track = (language: string) => ({ language, passages })

describe('trackToShow', () => {
  const tracks = [track('en'), track('vi')]

  it('follows the interface language, then the lesson language, when the learner chose nothing', () => {
    expect(trackToShow({ tracks, lessonLanguage: 'en' }, 'vi', null)?.language).toBe('vi')
    expect(trackToShow({ tracks: [track('en'), track('fr')], lessonLanguage: 'en' }, 'vi', null)?.language).toBe('en')
    expect(trackToShow({ tracks: [track('fr')], lessonLanguage: 'en' }, 'vi', null)).toBeNull()
  })

  it('follows the choice, and falls back to the default on a Video without that language', () => {
    expect(trackToShow({ tracks, lessonLanguage: 'en' }, 'vi', 'en')?.language).toBe('en')
    expect(trackToShow({ tracks, lessonLanguage: 'en' }, 'vi', 'off')).toBeNull()
    expect(trackToShow({ tracks, lessonLanguage: 'en' }, 'vi', 'fr')?.language).toBe('vi')
  })

  it('counts a regional track as its language, after an exact match', () => {
    expect(trackToShow({ tracks: [track('en-GB'), track('fr')], lessonLanguage: 'fr' }, 'en', null)?.language).toBe(
      'en-GB',
    )
    expect(trackToShow({ tracks: [track('en-GB'), track('en')], lessonLanguage: 'fr' }, 'en', null)?.language).toBe(
      'en',
    )
  })

  it('shows nothing without a track', () => {
    expect(trackToShow({ tracks: [], lessonLanguage: 'en' }, 'en', 'en')).toBeNull()
  })
})

describe('the choice kept on the device', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('is none at first, then the last choice', () => {
    const kept = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => kept.set(k, v),
    })
    expect(captionChoice()).toBeNull()
    rememberCaptionChoice('off')
    expect(captionChoice()).toBe('off')
    rememberCaptionChoice('vi')
    expect(captionChoice()).toBe('vi')
  })

  it('is none, without an error, where the browser blocks storage', () => {
    const blocked = () => {
      throw new Error('blocked')
    }
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
    expect(() => rememberCaptionChoice('off')).not.toThrow()
    expect(captionChoice()).toBeNull()
  })
})

describe('the captions on the video step', () => {
  const render = (node: React.ReactNode) =>
    // eslint-disable-next-line react/no-children-prop -- the typed overload wants children as a prop
    renderToStaticMarkup(createElement(NextIntlClientProvider, { locale: 'en', messages: en, children: node }))
  const lesson = { lessonTitle: 'L', videoTitle: 'V', activityIndex: 1, activityCount: 2 }
  const captions = (language: string | null) =>
    render(createElement(LessonCaptions, { languages: ['en', 'vi'], language, text: 'Xin chào', onChoose: () => {} }))

  it('offer off and each language by its own name, and mark the language of the text', () => {
    const html = captions('vi')
    expect(html).toMatch(/<p[^>]*lang="vi"[^>]*>Xin chào<\/p>/)
    expect([...html.matchAll(/<option[^>]*>([^<]*)</g)].map((m) => m[1])).toEqual([
      en.lesson.captionsOff,
      'English',
      'Tiếng Việt',
    ])
    expect(captions(null)).not.toContain('Xin chào')
  })

  it('come right after the player frame, with no live region that reads them out', () => {
    expect(captions('vi')).not.toMatch(/aria-live|role="(status|alert|log)"/)
    const html = render(
      createElement(LessonVideoView, {
        lesson,
        state: 'ready',
        quizHref: '/q',
        captions: createElement('i', null, 'CAP'),
      }),
    )
    expect(html).toMatch(/aria-label="Video: V"[^>]*>.*<\/div><i>CAP<\/i>/)
  })
})
