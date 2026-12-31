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
import { chooseKeepLearning } from '@/features/learning/services/choose-keep-learning'
import { courses, otherLessons } from '../../lessons/_data/courses'
import { BottomBar } from '@/features/shared/components/bottom-bar'
import { drafted } from '../../draft/_data/draft'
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
  [Slides, '/studio/video'],
  [Quiz, '/studio/summary'],
] as const)('%#: the optional state says so and offers Skip', async (page, href) => {
  const html = await render(page, 'optional')
  expect(html).toContain(en.lesson.optional)
  expect(html).toMatch(new RegExp(`href="${href}"[^>]*>${en.lesson.skipOptional}</a>`))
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

it('opens the new reef piece without a map after a rewarded lesson outside every course', async () => {
  const html = await render(Summary, 'suggested', 'vi')
  expect(html).toContain(vi.summary.headline.replace('{title}', otherLessons[0]!.title))
  expect(html).toContain('href="/studio/ocean?state=new-coral"')
  expect(html).not.toContain('/studio/course-map')
})

// The next lesson leads and Home stays one quiet step away.
const primary = (html: string) => html.match(/<a[^>]*bg-primary[^>]*>/)?.[0] ?? ''

it.each([
  ['next', 'vi', vi.summary.nextLesson, '/studio/video'],
  ['next', 'en', en.summary.nextLesson, '/studio/video'],
  ['started', 'en', en.home.keepLearning, '/studio/video'],
  ['suggested', 'en', en.summary.startLesson, '/studio/video'],
  ['skipped', 'en', en.summary.startLesson, '/studio/video'],
  ['repeat', 'en', en.summary.nextLesson, '/studio/video'],
  ['course-done', 'en', en.courseMap.quiz, '/studio/course-quiz'],
  ['course-done-no-quiz', 'en', en.courseTreasure.open, '/studio/course-treasure'],
] as const)(
  'leads from the %s summary (%s) to the next step and keeps Home quiet',
  async (state, locale, label, href) => {
    const html = await render(Summary, state, locale)
    const m = locale === 'en' ? en : vi
    expect(primary(html)).toContain(`href="${href}"`)
    expect(html).toContain(`>${label}</a>`)
    expect(html).toContain(`>${m.summary.later}</a>`)
    // The mark in the shared header leads to the real home page on every Studio screen.
    const body = html.replace(/<header[\s\S]*?<\/header>/, '')
    expect(body).not.toMatch(/<a[^>]* href="\/(?!studio)|<a href="\/(?!studio)/)
  },
)

it.each(['none', 'failed', 'preview'])('leads Home from the %s summary', async (state) => {
  const html = await render(Summary, state)
  expect(primary(html)).toContain('href="/studio/home"')
  expect(html).not.toContain(en.summary.later)
  expect(html.includes(en.home.allDone)).toBe(state === 'none')
})

it.each(['next', 'course-done', 'none', 'failed', 'preview'])('offers the %s lesson again', async (state) => {
  for (const [locale, m] of [
    ['en', en],
    ['vi', vi],
  ] as const)
    expect(await render(Summary, state, locale)).toMatch(new RegExp(`href="/studio/video"[^>]*>${m.summary.again}</a>`))
})

it('names the same next lesson as the home rule', async () => {
  const target = chooseKeepLearning({ courses, otherLessons }, 'open-questions')
  expect(await render(Summary, 'next')).toContain(target!.title)
})

it('lists each reward on the summary, and none after a repeat', async () => {
  const html = await render(Summary, 'streak')
  for (const line of [en.summary.rewardDaily, en.summary.rewardLesson, 'Streak bonus: 7 days in a row'])
    expect(html).toContain(line)
  const repeat = await render(Summary, 'repeat')
  expect(repeat).not.toContain(en.summary.rewardsTitle)
  expect(repeat).toContain('href="/studio/ocean?state=small"')
})

it('shows no course and no claim when the lessons cannot be read', async () => {
  const html = await render(Summary, 'failed')
  expect(html).not.toContain('/studio/course-map')
  expect(html).toContain(en.summary.rewardsTitle)
})

it('announces a finished course in the headline', async () => {
  const headline = en.summary.courseHeadline.replace('{title}', courses[0]!.title)
  expect(await render(Summary, 'course-done')).toContain(headline)
  expect(await render(Summary, 'next')).not.toContain(headline)
})

it('does not call an earlier lesson of the course the next one', async () => {
  for (const [locale, m] of [
    ['en', en],
    ['vi', vi],
  ] as const) {
    const html = await render(Summary, 'skipped', locale)
    expect(html).toContain(m.summary.remainingLabel)
    expect(html).not.toContain(`>${m.summary.nextLabel}<`)
    expect(html).not.toContain(m.summary.nextLesson)
  }
})

it('names the rewards region, and has none when the summary lists no reward', async () => {
  const html = await render(Summary, 'next')
  const id = html.match(/<section aria-labelledby="([^"]+)"/)?.[1]
  expect(html).toContain(`<h2 id="${id}" class="sr-only">${en.summary.rewardsTitle}</h2>`)
  expect(await render(Summary, 'repeat')).not.toContain('<section class="rounded-lg bg-tile')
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

// next/link does not keep a fixed attribute order.
const link = (html: string, href: string) =>
  html.match(/<a [^>]*>[\s\S]*?<\/a>/g)?.find((a) => a.slice(0, a.indexOf('>')).includes(`href="${href}"`)) ?? ''

it.each(['en', 'vi'])('leads from a finished course to its quiz or its chest (%s)', async (locale) => {
  const m = locale === 'en' ? en : vi
  const offer = m.courseTreasure.offer.replace('{title}', courses[0]!.title)

  const quiz = await render(Summary, 'course-done', locale)
  expect(primary(quiz)).toContain('href="/studio/course-quiz"')
  expect(link(quiz, '/studio/course-treasure')).toContain(offer)

  const noQuiz = await render(Summary, 'course-done-no-quiz', locale)
  expect(primary(noQuiz)).toContain('href="/studio/course-treasure"')
  expect(link(noQuiz, '/studio/course-treasure')).toContain(`>${m.courseTreasure.open}</a>`)
  expect(noQuiz.match(/href="\/studio\/course-treasure"/g)).toHaveLength(1)

  expect(await render(Summary, 'next', locale)).not.toContain('/studio/course-treasure')
})

it.each(['en', 'vi'])('offers a waiting chest on the home page (%s)', async (locale) => {
  const m = locale === 'en' ? en : vi
  const one = await render(Home, 'chest', locale)
  expect(link(one, '/studio/course-treasure')).toContain(m.courseTreasure.offer.replace('{title}', courses[0]!.title))
  const several = await render(Home, 'chests', locale)
  expect(link(several, '/studio/ocean?state=collection#treasures')).toContain(
    m.courseTreasure.waiting.replace('{count}', '2'),
  )
  const none = await render(Home, 'courses', locale)
  expect(none).not.toContain('/studio/course-treasure')
  expect(none).not.toContain('#treasures')
})

it('leads from the finished course quiz to the chest, and keeps the map', async () => {
  const { default: CourseQuiz } = await import('../../course-quiz/page')
  const chest = await render(CourseQuiz, 'done-chest')
  expect(primary(chest)).toContain('href="/studio/course-treasure"')
  expect(chest).toContain('href="/studio/course-map?state=complete"')
  expect(primary(await render(CourseQuiz, 'done'))).toContain('href="/studio/course-map?state=complete"')
})

const stateLink = (html: string, href: string) =>
  html.match(new RegExp(`<a[^>]*href="${href.replace('?', '\\?')}"[^>]*>[^<]*`))?.[0]

it.each([
  [Quiz, 'correct-video-left', en.lesson.finishVideo, '/studio/summary', true],
  [Quiz, 'wrong-video-left', en.lesson.finishVideo, '/studio/summary', false],
  [Quiz, 'correct-quiz-left', en.lesson.finishQuiz, '/studio/summary', true],
  [Slides, 'video-left', en.lesson.finishVideo, '/studio/summary', true],
  [Video, 'watched', en.quiz.continue, '/studio/summary', true],
  [Video, 'no-quiz-video-left', en.lesson.finishVideo, '/studio/summary', true],
] as const)('%#: the %s state names what is left, or leads on', async (page, state, label, href, main) => {
  const found = stateLink(await render(page, state), href)
  expect(found).toContain(label)
  expect(found?.includes('bg-primary')).toBe(main)
})

// The bottom bar is a list too.
const content = (html: string) => html.split('<nav')[0]!
const rows = (html: string) => content(html).match(/<li[ >][\s\S]*?<\/li>/g) ?? []
const messagesFor = (locale: string) => (locale === 'en' ? en : vi)

it.each(['en', 'vi'])('lists members in the given order with their newest treasures (%s)', async (locale) => {
  const { default: Members } = await import('../../members/page')
  const m = messagesFor(locale)
  const html = await render(Members, 'many', locale)
  const list = rows(html)
  expect(list).toHaveLength(8)
  const names = list.map((row) => row.match(/class="font-extrabold">([^<]+)/)?.[1])
  expect(names).toEqual(['Phương', 'Minh', 'Bảo', 'Lan', 'Hà', 'Tú', 'Huy', 'Mai'])
  expect(list[0]!.match(/rewards\/treasures\/small/g)).toHaveLength(16)
  expect(list[0]).toContain(m.treasureNames.pearl)
  expect(list[3]).toContain('bg-selected')
  expect(list[3]).toContain(`>${m.members.you}<`)
  expect(list[3]).toContain('href="/studio/ocean"')
  expect(list[0]).toContain('href="/studio/member-ocean"')
  expect(list[6]).toContain('data-avatar="none"')
  expect(list[7]).not.toContain('sr-only')
})

it.each(['many', 'few', 'long', 'alone', 'error'])('keeps the %s member list links inside Studio', async (state) => {
  const { default: Members } = await import('../../members/page')
  const body = (await render(Members, state)).replace(/<header[\s\S]*?<\/header>/, '')
  expect(body).not.toMatch(/<a[^>]* href="\/(?!studio)/)
})

it.each(['en', 'vi'])('offers a retry when the members cannot be read (%s)', async (locale) => {
  const { default: Members } = await import('../../members/page')
  const html = await render(Members, 'error', locale)
  expect(link(html, '/studio/members')).toContain(messagesFor(locale).courseTreasure.retry)
  expect(content(html)).not.toContain('<ul')
})

it.each(['treasures', 'new-member', 'large', 'long-name'])(
  'shows a visitor the reef and treasures only (%s)',
  async (state) => {
    const { default: Visit } = await import('../../member-ocean/page')
    for (const locale of ['en', 'vi']) {
      const m = messagesFor(locale)
      const html = await render(Visit, state, locale)
      const body = html.replace(/<header[\s\S]*?<\/header>/, '').replace(/<nav[\s\S]*?<\/nav>/, '')
      expect(body).not.toContain('data-reef-overlay')
      expect(body).not.toContain('lesson-')
      expect(body).not.toContain('Everyday conversations')
      expect(body).not.toContain(m.courseTreasure.collection)
      // The only link is the way back: treasure tiles are plain.
      expect(body.match(/<a [^>]*href="[^"]*"/g)).toEqual([expect.stringContaining('href="/studio/members"')])
      expect(html.includes(m.members.noTreasures)).toBe(state === 'new-member')
    }
  },
)

it.each(['en', 'vi'])('leads back to People when a member is not found (%s)', async (locale) => {
  const { default: Visit } = await import('../../member-ocean/page')
  const html = await render(Visit, 'not-found', locale)
  expect(html).toContain(messagesFor(locale).members.notFoundTitle)
  expect(content(html)).toContain('href="/studio/members"')
})

it.each(['en', 'vi'])('holds People in place of Review in both bars (%s)', async (locale) => {
  const m = messagesFor(locale)
  const items = async (base?: string) =>
    rows(
      (await render(async () => createElement(BottomBar, { base }), 'many', locale)).replace(/<\/?nav[^>]*>/g, ''),
    ).map((row) => [row.match(/href="([^"]*)"/)?.[1], row.match(/<\/span>([^<]+)<\/a>/)?.[1]])
  const bar = (base: string, home: string) => [
    [home, m.nav.home],
    [`${base}/explore`, m.nav.explore],
    [`${base}/lessons`, m.nav.lessons],
    [`${base}/members`, m.nav.members],
  ]
  expect(await items('/studio')).toEqual(bar('/studio', '/studio/home'))
  expect(await items()).toEqual(bar('', '/'))
})

it.each(['en', 'vi'])('says on the privacy page what other members see (%s)', async (locale) => {
  const { default: Privacy } = await import('../../privacy/page')
  expect(await render(async () => createElement(Privacy), 'success', locale)).toContain(
    messagesFor(locale).privacy.ocean,
  )
})

it.each(['en', 'vi'])('reaches Review from Home (%s)', async (locale) => {
  const label = messagesFor(locale).review.tag
  for (const state of ['courses', 'review'])
    expect(link(await render(Home, state, locale), '/studio/review')).toContain(`>${label}</a>`)
})

it.each(['en', 'vi'])('links My Ocean to the member list (%s)', async (locale) => {
  const { default: Ocean } = await import('../../ocean/page')
  for (const state of ['empty', 'collection', 'full-4'])
    expect(link(content(await render(Ocean, state, locale)), '/studio/members')).toContain(
      messagesFor(locale).members.title,
    )
})
