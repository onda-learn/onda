import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextIntlClientProvider } from 'next-intl'
import { describe, expect, it } from 'vitest'
import en from '@/messages/en.json'
import { LessonVideoView } from '@/features/learning/components/lesson-video-view'
import { ReviewDoneView } from '@/features/learning/components/review-session-views'
import { replayLinks } from '@/features/learning/services/review-reads'

const render = (node: React.ReactNode) =>
  // eslint-disable-next-line react/no-children-prop -- the typed overload wants children as a prop
  renderToStaticMarkup(createElement(NextIntlClientProvider, { locale: 'en', messages: en, children: node }))
const lesson = { lessonTitle: 'L', videoTitle: 'V', activityIndex: 1, activityCount: 2 }
const video = (reviewHref?: string) =>
  render(createElement(LessonVideoView, { lesson, state: 'ready', quizHref: '/q', reviewHref }))

describe('review screens', () => {
  it('the closing heading can take focus', () => {
    const html = render(createElement(ReviewDoneView, { lessonsHref: '/lessons' }))
    expect(html).toMatch(/<h1[^>]*tabindex="-1"[^>]*>Review done/)
  })

  it('the video offers the way back only when it has a review link', () => {
    expect(video('/review/daily')).toContain('href="/review/daily"')
    expect(video('/review/daily')).toContain('Back to review')
    expect(video()).not.toContain('Back to review')
  })

  it('the review replay link carries the review marker', async () => {
    const data = (table: string) =>
      table === 'quiz_questions'
        ? [{ id: 'q1', lesson_id: 'l1', activity_id: 'a2' }]
        : [
            { id: 'a1', lesson_id: 'l1', kind: 'video', position: 1 },
            { id: 'a2', lesson_id: 'l1', kind: 'quiz', position: 2 },
          ]
    const client = { from: (t: string) => ({ select: () => ({ in: async () => ({ data: data(t), error: null }) }) }) }
    const cards = [{ kind: 'question', lessonId: 'l1', question: { id: 'q1' } }]
    const links = await replayLinks(client as never, cards as never)
    expect(links.success && links.data.get('q1')).toBe('/lessons/l1/1?from=review')
  })
})
