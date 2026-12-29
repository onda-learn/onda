import { existsSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextIntlClientProvider } from 'next-intl'
import { afterEach, describe, expect, it, vi } from 'vitest'
import en from '@/messages/en.json'
import { QuizView } from '@/features/learning/components/quiz-view'
import { ReviewQuestionView } from '@/features/learning/components/review-session-views'
import type { QuizPhase } from '@/features/learning/quiz-state'
import { Treasure } from '@/features/ocean/components/treasure'

const render = (node: React.ReactNode) =>
  // eslint-disable-next-line react/no-children-prop -- the typed overload wants children as a prop
  renderToStaticMarkup(createElement(NextIntlClientProvider, { locale: 'en', messages: en, children: node }))
const quiz = (phase: QuizPhase) =>
  render(
    createElement(QuizView, {
      quiz: { questionIndex: 1, questionCount: 2, prompt: 'Pick', choices: ['A', 'B'] },
      phase,
      selectedIndex: 0,
      replayHref: '/r',
      nextHref: '/n',
    }),
  )
const review = (phase: 'wrong' | 'correct') =>
  render(
    createElement(ReviewQuestionView, {
      prompt: 'Pick',
      choices: ['A', 'B'],
      phase,
      selectedIndex: 0,
      replayHref: '/r',
      isLast: false,
    }),
  )

describe('the confetti', () => {
  it('falls for a right answer only, in a quiz and in the daily review', () => {
    expect(quiz('correct')).toContain('data-confetti')
    for (const phase of ['question', 'checking', 'wrong', 'offline', 'save-failed'] as const)
      expect(quiz(phase), phase).not.toContain('data-confetti')
    expect(review('correct')).toContain('data-confetti')
    expect(review('wrong')).not.toContain('data-confetti')
  })
})

describe('the wobble', () => {
  it('shakes the chosen row for a wrong answer only, in a quiz and in the daily review', () => {
    expect(quiz('wrong').match(/animate-wobble/g)).toHaveLength(1)
    for (const phase of ['question', 'checking', 'correct', 'offline', 'earlier'] as const)
      expect(quiz(phase), phase).not.toContain('animate-wobble')
    expect(review('wrong').match(/animate-wobble/g)).toHaveLength(1)
    expect(review('correct')).not.toContain('animate-wobble')
  })
})

const treasure = (initial: 'closed' | 'opening' | 'revealed' | 'saved' | 'error', item: 'pearl' | null) =>
  render(
    createElement(
      Treasure,
      {
        initial,
        title: 'Course',
        count: 1,
        item,
        collectionHref: '/c',
        openAction: vi.fn(),
      } as unknown as React.ComponentProps<typeof Treasure>,
      null,
    ),
  )

describe('the course treasure', () => {
  it('cheers when the chest opens, not before and not on a later visit', () => {
    for (const phase of ['opening', 'revealed'] as const)
      expect(treasure(phase, 'pearl'), phase).toContain('data-confetti')
    // 'opening' without a prize is the wait for the server, which can still fail.
    for (const phase of ['closed', 'opening', 'error'] as const)
      expect(treasure(phase, null), phase).not.toContain('data-confetti')
    expect(treasure('saved', 'pearl')).not.toContain('data-confetti')
  })
})

describe('the chime', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('plays three notes once a tap has made sound ready, and nothing before', async () => {
    const start = vi.fn()
    const param = {
      value: 0,
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    }
    const node = {
      frequency: param,

      gain: param,
      type: '',
      connect: (to: unknown) => to,
      start,
      stop: vi.fn(),
    }
    vi.stubGlobal(
      'AudioContext',
      class {
        state = 'running'
        currentTime = 0
        destination = {}
        resume = async () => {}
        createOscillator = () => node
        createGain = () => node
      },
    )
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    const sound = await import('@/features/learning/correct-sound')
    sound.playCorrect()
    expect(start).not.toHaveBeenCalled()
    sound.readyAnswer()
    sound.playCorrect()
    expect(new Set(start.mock.calls.map(([at]) => at)).size).toBe(3)
  })

  it('stays silent in a browser without Web Audio', async () => {
    vi.stubGlobal('AudioContext', undefined)
    const sound = await import('@/features/learning/correct-sound')
    expect(() => {
      sound.readyAnswer()
      sound.playCorrect()
      void sound.playWrong()
    }).not.toThrow()
  })
})

describe('the recordings', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it.each([
    ['readyCheer', 'playCheer', '/sounds/crowd-cheer.mp3'],
    ['readyAnswer', 'playWrong', '/sounds/wrong-ohh.mp3'],
  ] as const)('%s loads it in a tap, and a failed load stays silent and loads again', async (ready, play, url) => {
    const start = vi.fn()
    vi.stubGlobal(
      'AudioContext',
      class {
        state = 'running'
        destination = {}
        resume = async () => {}
        decodeAudioData = async () => ({})
        createBufferSource = () => ({ connect: vi.fn(), start })
      },
    )
    const load = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(new Response('x'))
    vi.stubGlobal('fetch', load)
    const sound = await import('@/features/learning/correct-sound')
    await sound[play]()
    sound[ready]()
    await sound[play]()
    expect(start).not.toHaveBeenCalled()
    sound[ready]()
    await sound[play]()
    expect(load.mock.calls).toEqual([[url], [url]])
    expect(existsSync(`public${url}`)).toBe(true)
    expect(start).toHaveBeenCalledOnce()
  })
})
