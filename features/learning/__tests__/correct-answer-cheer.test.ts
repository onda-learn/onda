import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextIntlClientProvider } from 'next-intl'
import { afterEach, describe, expect, it, vi } from 'vitest'
import en from '@/messages/en.json'
import { QuizView } from '@/features/learning/components/quiz-view'
import { ReviewQuestionView } from '@/features/learning/components/review-session-views'
import type { QuizPhase } from '@/features/learning/quiz-state'

const render = (node: React.ReactNode) =>
  // eslint-disable-next-line react/no-children-prop -- the typed overload wants children as a prop
  renderToStaticMarkup(createElement(NextIntlClientProvider, { locale: 'en', messages: en, children: node }))
const quiz = (phase: QuizPhase) =>
  render(
    createElement(QuizView, {
      quiz: { questionIndex: 1, questionCount: 2, prompt: 'Pick', choices: ['A', 'B'] },
      phase,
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
    const node = { frequency: param, gain: param, type: '', connect: (to: unknown) => to, start, stop: vi.fn() }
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
    const sound = await import('@/features/learning/correct-sound')
    sound.playCorrect()
    expect(start).not.toHaveBeenCalled()
    sound.readySound()
    sound.playCorrect()
    expect(new Set(start.mock.calls.map(([at]) => at)).size).toBe(3)
  })

  it('stays silent in a browser without Web Audio', async () => {
    vi.stubGlobal('AudioContext', undefined)
    const sound = await import('@/features/learning/correct-sound')
    expect(() => {
      sound.readySound()
      sound.playCorrect()
    }).not.toThrow()
  })
})
