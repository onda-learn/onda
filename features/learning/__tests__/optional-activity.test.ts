import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextIntlClientProvider } from 'next-intl'
import { describe, expect, it } from 'vitest'
import en from '@/messages/en.json'
import { ActivityLabel } from '@/features/learning/components/activity-label'
import { LessonSlidesView } from '@/features/learning/components/lesson-slides-view'
import { LessonVideoView, type VideoViewState } from '@/features/learning/components/lesson-video-view'
import { QuizView } from '@/features/learning/components/quiz-view'
import type { QuizPhase } from '@/features/learning/quiz-state'
import type { Slide } from '@/server/lessons/lesson-content'

const render = (node: React.ReactNode) =>
  // eslint-disable-next-line react/no-children-prop -- the typed overload wants children as a prop
  renderToStaticMarkup(createElement(NextIntlClientProvider, { locale: 'en', messages: en, children: node }))
const skip = (html: string) =>
  html.match(/<a [^>]*>[^<]*<\/a>/g)?.find((a) => a.includes(`>${en.lesson.skipOptional}<`))

it('says that an activity is optional, with or without a label', () => {
  expect(render(createElement(ActivityLabel, { isOptional: true }))).toContain(en.lesson.optional)
  expect(render(createElement(ActivityLabel, { title: 'Watch', isOptional: true }))).toContain(en.lesson.optional)
  expect(render(createElement(ActivityLabel, { title: 'Watch' }))).not.toContain(en.lesson.optional)
})

const slides: Slide[] = [1, 2].map((n) => ({ id: `${n}`, layout: 'title', title: `Slide ${n}`, subtitle: 's' }))
const slidesAt = (index: number, skipHref?: string, saveFailed = false) =>
  render(
    createElement(LessonSlidesView, {
      lesson: { lessonTitle: 'L', activityIndex: 1, activityCount: 2 },
      slides,
      index,
      onIndex: () => {},
      nextHref: '/next',
      skipHref,
      saveFailed,
    }),
  )

describe('Skip on slides', () => {
  it('leads on before the last slide, only when the caller offers it', () => {
    expect(skip(slidesAt(0, '/next'))).toContain('href="/next"')
    expect(skip(slidesAt(0))).toBeUndefined()
  })

  it('stays away where Continue leads to the same place', () => {
    expect(skip(slidesAt(1, '/next'))).toBeUndefined()
    expect(skip(slidesAt(1, '/next', true))).toBeUndefined()
  })
})

const quizAt = (phase: QuizPhase, nextHref: string, skipHref: string | undefined = '/next') =>
  render(
    createElement(QuizView, {
      quiz: { questionIndex: 1, questionCount: 2, prompt: 'P', choices: ['a', 'b'] },
      phase,
      replayHref: '/replay',
      nextHref,
      skipHref,
    }),
  )

describe('Skip on a quiz', () => {
  it.each(['question', 'checking', 'wrong', 'correct', 'offline'] as const)(
    'leads to the next activity from the %s phase of an earlier question',
    (phase) => expect(skip(quizAt(phase, '/next-question'))).toContain('href="/next"'),
  )

  it('stays away where Continue leads to the same place', () => {
    expect(skip(quizAt('wrong', '/next'))).toBeUndefined()
    expect(skip(quizAt('correct', '/next'))).toBeUndefined()
    expect(skip(quizAt('question', '/next'))).toBeDefined()
  })
})

describe('Skip on a video', () => {
  const videoAt = (
    state: VideoViewState,
    quiz: { quizHref?: string; quizDone?: boolean } = {},
    activityOptional = true,
  ) =>
    render(
      createElement(LessonVideoView, {
        lesson: { lessonTitle: 'L', videoTitle: 'V', activityIndex: 1, activityCount: 2, activityOptional },
        state,
        playNextHref: '/next',
        ...quiz,
      }),
    )

  it('leads on when the video failed, or only a finished quiz follows', () => {
    expect(skip(videoAt('error'))).toContain('href="/next"')
    expect(skip(videoAt('save-failed'))).toContain('href="/next"')
    expect(skip(videoAt('ready', { quizHref: '/quiz', quizDone: true }))).toContain('href="/next"')
  })

  it('stays away on a required video, and where another button leads on', () => {
    expect(skip(videoAt('error', {}, false))).toBeUndefined()
    expect(skip(videoAt('ready'))).toBeUndefined()
    expect(skip(videoAt('error', { quizHref: '/next' }))).toBeUndefined()
  })
})
