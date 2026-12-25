import { treasureIds, treasureImage } from '@/features/ocean/services/treasures'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextIntlClientProvider } from 'next-intl'
import { expect, it, vi as vitest } from 'vitest'
import en from '@/messages/en.json'
import vi from '@/messages/vi.json'
import Home from '../../home/page'
import Summary from '../../summary/page'
import Video from '../../video/page'
import Slides from '../../slides/page'
import Quiz from '../../quiz/page'
import Language from '../../language/page'
import Password from '../../set-password/page'
import Review from '../../lesson-review/page'
import Profile from '../../profile/page'
import Daily from '../../daily-review/page'
import MapPage from '../../course-map/page'
import Draft from '../../draft/page'
import { drafted } from '../../draft/_data/draft'
import { lesson } from '../../video/_data/lesson'
import type { StudioProps } from '../pick-state'

vitest.mock('next/navigation', () => ({ useRouter: () => ({}) }))
vitest.mock('@/features/companion/components/may-home-dialog', () => ({ MayHomeDialog: () => null }))

async function render(
  page: (props: StudioProps) => Promise<React.ReactElement>,
  state: string,
  locale = 'en',
  item?: string,
) {
  const screen = await page({ searchParams: Promise.resolve({ state, item }) })
  return renderToStaticMarkup(
    // eslint-disable-next-line react/no-children-prop -- the provider requires children in its props
    createElement(NextIntlClientProvider, {
      locale,
      timeZone: 'UTC',
      messages: locale === 'en' ? en : vi,
      children: screen,
    }),
  )
}

it('shows featured courses after the learner’s own courses', async () => {
  const html = await render(Home, 'featured')
  expect(html).toContain(en.home.courses)
  expect(html.indexOf(en.home.featured)).toBeGreaterThan(html.indexOf(en.home.courses))
})

it.each([
  ['leftVideo', Video],
  ['leftSlides', Slides],
  ['leftQuiz', Quiz],
] as const)('shows %s with links to each step', async (message, page) => {
  const html = await render(page, 'left')
  expect(html).toContain(en.lesson[message])
  expect(html).toContain('aria-current="step"')
  for (const route of ['slides', 'video', 'quiz']) expect(html).toContain('href="/studio/' + route + '"')
})

it.each([
  ['video', Video, 'ready', 'Watch the question land'],
  ['slides', Slides, 'preview', drafted.labels.slides!.title],
  ['quiz', Quiz, 'question', 'Spot the open question'],
  ['quiz preview', Quiz, 'preview', drafted.labels.quiz!.title],
] as const)('names the step on the %s and on its segment of the bar', async (_, page, state, title) => {
  const html = await render(page, state)
  expect(html).toContain(`>${title}</`)
  expect(html).toMatch(new RegExp(`aria-label="Open step \\d: ${title}"`))
})

it('uses the localized summary and omits the map for a standalone lesson', async () => {
  const html = await render(Summary, 'standalone', 'vi')
  expect(html).toContain(vi.summary.headline.replace('{title}', lesson.lessonTitle))
  expect(html).not.toContain('/studio/course-map')
})

it('returns to the profile after changing language', async () => {
  expect(await render(Language, 'en')).toContain('href="/studio/profile"')
})

it('shows the recovery error for a reused password', async () => {
  expect(await render(Password, 'same-password')).toContain(en.setPassword.errorSamePassword)
})

it('shows a confirmation that differs, and sign-up on a dead link', async () => {
  expect(await render(Password, 'confirm-error')).toContain(en.setPassword.errorConfirmPassword)
  expect(await render(Password, 'expired-link-sign-up')).toContain('href="/studio/sign-up"')
  expect(await render(Password, 'expired-link')).not.toContain('/studio/sign-up')
})

it('shows the private notes notice during admin review', async () => {
  expect(await render(Review, 'waiting')).toContain(en.lessonReview.notesPrivate)
})

it.each([
  [MapPage, 'space', '/studio/video'],
  [MapPage, 'not-found', '/studio/lessons'],
  [Draft, 'draft-tab', '/studio/slides?state=preview'],
] as const)('keeps %s %s links inside Studio', async (page, state, href) => {
  const html = await render(page, state)
  expect(html).toContain(`href="${href}"`)
  expect(html).not.toContain('href="/lessons')
})

it('shows review, authored lessons and memory in production order', async () => {
  const html = await render(Profile, 'full')
  expect(html).toContain(en.lessonReview.listTitle)
  expect(html.indexOf(en.myLessons.title)).toBeGreaterThan(html.indexOf(en.lessonReview.listTitle))
  expect(html.indexOf(en.mayMemory.title)).toBeGreaterThan(html.indexOf(en.myLessons.title))
})

it('offers the way back to daily review after replay', async () => {
  expect(await render(Daily, 'wrong')).toContain('href="/studio/video?state=from-review"')
})

it('disables the rating controls while saving a card', async () => {
  expect((await render(Daily, 'card-saving')).match(/disabled=""/g)).toHaveLength(4)
})

it('previews the authored slides and questions and returns to the draft', async () => {
  const slides = await render(Slides, 'preview')
  expect(slides).toContain(drafted.title)
  expect(slides).toContain('href="/studio/quiz?state=preview"')
  const quiz = await render(Quiz, 'preview')
  expect(quiz).toContain(drafted.questions[0]!.prompt)
  expect(quiz).toContain('href="/studio/draft?state=draft-tab"')
  expect(await render(Summary, 'preview')).toContain(drafted.title)
})

it('opens new coral without a map after a rewarded standalone lesson', async () => {
  const html = await render(Summary, 'standalone')
  expect(html).toContain('href="/studio/ocean?state=new-coral"')
  expect(html).not.toContain('/studio/course-map')
})

it.each(['en', 'vi'])('keeps the quiz optional and the course complete after a chest error (%s)', async (locale) => {
  const { default: Treasure } = await import('../../course-treasure/page')
  const messages = locale === 'en' ? en : vi
  const failed = await render(Treasure, 'error', locale)
  expect(failed).toContain(messages.courseMap.completeTitle)
  expect(failed).toContain(messages.courseTreasure.retry)
  expect(failed).toContain('href="/studio/course-quiz"')
  expect(failed).not.toContain(messages.treasureNames.compass)
  expect(await render(Treasure, 'revealed', locale)).toContain(messages.treasureNames.compass)
})

it.each(['en', 'vi'])('links a completed course to its chest and private finds (%s)', async (locale) => {
  const { default: Ocean } = await import('../../ocean/page')
  expect(await render(MapPage, 'complete', locale)).toContain('href="/studio/course-treasure"')
  expect(await render(Summary, 'complete', locale)).toContain('href="/studio/course-treasure"')
  expect(await render(Ocean, 'collection', locale)).toContain('/rewards/treasures/small/compass.webp')
  expect(await render(Ocean, 'collection-error', locale)).toContain('href="/studio/ocean?state=collection"')
})

it.each(['en', 'vi'])('reveals the corresponding illustration and name for every collectible (%s)', async (locale) => {
  const { default: Treasure } = await import('../../course-treasure/page')
  const messages = locale === 'en' ? en : vi
  for (const id of treasureIds) {
    const html = await render(Treasure, 'saved', locale, id)
    expect(html).toContain(treasureImage(id))
    expect(html).toContain(messages.treasureNames[id])
  }
})

it.each(['full', 'full-2', 'full-3', 'full-4'])('lays twenty treasures on the live reef only (%s)', async (state) => {
  const { default: Ocean } = await import('../../ocean/page')
  const html = await render(Ocean, state)
  expect(html.match(/data-treasure=/g)).toHaveLength(20)
  expect(await render(Ocean, 'small')).not.toContain('data-treasure=')
})

it('shows the same treasures on the home reef', async () => {
  const { default: Ocean } = await import('../../ocean/page')
  const ids = (html: string) => html.match(/data-treasure="[^"]+"/g)
  expect(ids(await render(Home, 'treasures'))).toEqual(ids(await render(Ocean, 'collection')))
  expect(await render(Home, 'courses')).not.toContain('data-treasure=')
})

it.each(['en', 'vi'])('puts an unopened chest first and folds the older finds (%s)', async (locale) => {
  const { default: Ocean } = await import('../../ocean/page')
  const messages = locale === 'en' ? en : vi
  const html = await render(Ocean, 'collection', locale)
  const grid = html.slice(html.indexOf('id="treasures"'))
  const [shown, folded] = grid.split('<details')
  expect(shown!.match(/<li/g)).toHaveLength(6)
  expect(folded!.split('</details>')[0]!.match(/<li/g)).toHaveLength(31)
  expect(shown!.indexOf(messages.courseTreasure.open)).toBeLessThan(shown!.indexOf(messages.treasureNames.pearl))
  expect(shown).not.toContain('<time')
})

it.each(['en', 'vi'])('shows the date of a saved treasure on its own screen (%s)', async (locale) => {
  const { default: Treasure } = await import('../../course-treasure/page')
  expect(await render(Treasure, 'saved', locale)).toContain('2026')
})
