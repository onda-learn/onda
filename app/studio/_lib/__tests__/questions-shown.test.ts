import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextIntlClientProvider } from 'next-intl'
import { describe, expect, it, vi } from 'vitest'
import { drafted } from '@/app/studio/draft/_data/draft'
import { keys, lesson } from '@/app/studio/lesson-review/_data/lesson'
import { DraftPanel } from '@/features/lessons/components/draft-panel'
import { LessonReviewScreen } from '@/features/lessons/components/lesson-review-screen'
import type { DraftView } from '@/features/lessons/services/draft-view'
import en from '@/messages/en.json'

vi.mock('next/navigation', () => ({ useRouter: () => ({}), usePathname: () => '/' }))

const render = (node: ReactNode) =>
  // eslint-disable-next-line react/no-children-prop -- the typed overload wants children as a prop
  renderToStaticMarkup(createElement(NextIntlClientProvider, { locale: 'en', messages: en, children: node }))
const done = async () => ({ success: true as const, data: null })
const panel = (draft: DraftView, editing = false) =>
  render(
    createElement(DraftPanel, {
      draft,
      actions: {
        save: async () => ({ success: true as const, data: { version: 1 } }),
        reload: async () => {},
        saveReferences: async () => ({ success: true as const }),
        readFile: async () => ({ success: true as const, data: { text: '' } }),
      },
      start: { editing },
    }),
  )
const review = (questionsShown: number, total = 2) =>
  render(
    createElement(LessonReviewScreen, {
      lesson: {
        ...lesson,
        activities: lesson.activities.map((a) => ({ ...a, questionsShown, questions: a.questions.slice(0, total) })),
      },
      keys,
      waiting: true,
      version: 3,
      actions: { approve: done, decline: done, remove: done },
      learnerHref: '/',
    }),
  )
const options = (html: string) => {
  const select = /<select[^>]*questions-shown[^]*?<\/select>/.exec(html)?.[0] ?? ''
  return [...select.matchAll(/<option value="(\d+)"/g)].map((m) => Number(m[1]))
}

describe('how many questions a learner gets', () => {
  it('shows on the author and the admin views, never more than the quiz holds', () => {
    expect(panel({ ...drafted, questionsShown: 1 })).toContain('Asks 1 of 2, at random')
    expect(panel({ ...drafted, questionsShown: 9 })).toContain('Asks 2 of 2, at random')
    expect(review(1)).toContain('Asks 1 of 2, at random')
    expect(review(9)).toContain('Asks 2 of 2, at random')
  })

  it('shows no line for a quiz of one question', () => {
    expect(panel({ ...drafted, questions: drafted.questions.slice(0, 1) })).not.toContain('at random')
    expect(review(1, 1)).not.toContain('at random')
  })

  it('offers 1 to the larger of the questions and the stored number, at most 20', () => {
    expect(options(panel({ ...drafted, questionsShown: 1 }, true))).toEqual([1, 2])
    expect(options(panel({ ...drafted, questionsShown: 4 }, true))).toEqual([1, 2, 3, 4])
    const many = Array.from({ length: 25 }, (_, i) => ({ ...drafted.questions[0]!, id: `q${i}` }))
    expect(options(panel({ ...drafted, questions: many }, true))).toHaveLength(20)
    expect(options(panel({ ...drafted, questions: [] }, true))).toEqual([])
  })
})
