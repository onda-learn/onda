import { expect, test, type Locator, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed } from '@/supabase/seed'
import { service, update } from '@/tests/support/onda-db'
import { shownSlots } from '@/tests/support/reef'
import { signInAs } from '@/tests/support/sign-in'
import { searchList } from '@/tests/support/search-list'

type Messages = Record<string, Record<string, string>>
const en = JSON.parse(readFileSync('messages/en.json', 'utf8')) as Messages
const m = (key: string) => {
  const [group, name] = key.split('.')
  return en[group!]![name!]!
}

test.use({ locale: 'en', extraHTTPHeaders: { 'Accept-Language': 'en' } })
test.beforeAll(async () => {
  await seed()
})

const COURSE = 'Asking better questions'
const SAMPLE = 'Open and closed questions'
const SECOND = 'Ask follow-up questions'

// A fresh member per test: learning records are never deleted.
async function newMember() {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  await update('members', { id: created.data.user.id }, { display_name: 'Lan' })
  return { id: created.data.user.id, email, password }
}

const lessonId = async (title: string) =>
  (await service.from('lessons').select('id').eq('title', title).single()).data!.id as string

// A member whose records finish the sample lesson long ago: one coral, no streak.
async function memberWithCoral() {
  const who = await newMember()
  const lesson = (await service.from('lessons').select('id, lesson_activities(id)').eq('title', SAMPLE).single()).data!
  const longAgo = new Date(Date.now() - 9 * 86_400_000).toISOString()
  const rows = lesson.lesson_activities.map((a) => ({
    member_id: who.id,
    activity_id: a.id,
    lesson_id: lesson.id,
    created_at: longAgo,
  }))
  expect((await service.from('activity_progress').insert(rows)).error).toBeNull()
  return { ...who, lessonId: lesson.id as string }
}

// A member who finished the first activity of the second lesson just now: it is the keep-learning target, half done.
async function memberMidway() {
  const who = await newMember()
  const lesson = (
    await service.from('lessons').select('id, lesson_activities(id, position)').eq('title', SECOND).single()
  ).data!
  const first = [...lesson.lesson_activities].sort((a, b) => a.position - b.position)[0]!
  expect(
    (await service.from('activity_progress').insert({ member_id: who.id, activity_id: first.id, lesson_id: lesson.id }))
      .error,
  ).toBeNull()
  return { ...who, lessonId: lesson.id as string, activities: lesson.lesson_activities.length }
}

const player = async (page: Page, event: 'ready' | 'ended') => {
  await page.waitForFunction(() => Reflect.get(window, '__ondaPlayer') !== undefined)
  await page.evaluate((e) => Reflect.get(window, '__ondaPlayer')[e](), event)
}
const choice = (page: Page, text: string) => page.getByRole('button', { name: new RegExp(text) })
const check = (page: Page) => page.getByRole('button', { name: m('quiz.check'), exact: true })

const reefLink = (page: Page) => page.getByRole('link', { name: m('ocean.link'), exact: true })
const keepLearning = (page: Page) => page.getByRole('link', { name: m('home.keepLearning'), exact: true })
const bar = (page: Page) => page.getByRole('navigation', { name: m('nav.label') })
const tab = (page: Page, key: 'home' | 'explore' | 'lessons' | 'members') =>
  bar(page).getByRole('link', { name: m(`nav.${key}`), exact: true })

// True when `a` comes before `b` in the document, which is the reading order of a screen reader.
const precedes = async (a: Locator, b: Locator) =>
  a.evaluate((x, y) => !!(x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING), await b.elementHandle())

// The whole box of `el` sits above the top edge of the bottom bar.
async function aboveBar(page: Page, el: Locator) {
  const barBox = (await bar(page).boundingBox())!
  const box = (await el.boundingBox())!
  expect(box.y + box.height).toBeLessThanOrEqual(barBox.y + 0.5)
}

// Every animation name the reef uses.
const REEF_MOTION = [
  'bubble-rise',
  'ray-drift',
  'coral-sway',
  'plant-sway',
  'fish-swim',
  'fish-bob',
  'glide-bob',
  'glide-tilt',
  'jelly-rise',
  'jelly-squash',
  'seahorse-bob',
  'floor-shuffle',
  'coral-grow',
  'friend-in',
]

const motion = (page: Page, root = '[data-reef]') =>
  page.evaluate((selector) => {
    const reef = document.querySelector(selector)
    // Pieces that have not grown yet sit in hidden slots; they do not count.
    return (reef?.getAnimations({ subtree: true }) ?? [])
      .filter((a) => !(a.effect as KeyframeEffect).target?.closest('[display="none"]'))
      .map((a) => {
        const timing = a.effect!.getTiming()
        return {
          name: (a as CSSAnimation).animationName,
          duration: Number(timing.duration),
          iterations: timing.iterations,
        }
      })
  }, root)

// E06-REQ-08.1
for (const size of [
  { width: 390, height: 844 },
  { width: 360, height: 640 },
]) {
  test(`home answers what to learn today without scrolling at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size)
    await signInAs(page, await memberWithCoral())
    // The action is in view, and the bar does not cover it.
    await expect(keepLearning(page)).toBeInViewport({ ratio: 1 })
    await aboveBar(page, keepLearning(page))
    if (size.height >= 844) {
      await expect(page.getByRole('heading', { level: 1, name: 'Lan' })).toBeInViewport({ ratio: 1 })
      await expect(page.locator('[data-reef="compact"]')).toBeInViewport({ ratio: 1 })
      await expect(page.locator('[data-chip="stars"]')).toBeInViewport({ ratio: 1 })
      // Nothing learned yet: the streak chip waits for the first learning day.
      await expect(page.locator('[data-chip="streak"]')).toHaveCount(0)
    }
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(wide).toBeLessThanOrEqual(0)
  })
}

// E06-REQ-08.2: the pure function is unit-tested; here each state reaches the screen, and none blames the learner.
test("the greeting shows the avatar, the name and Mây's line for the state", async ({ page }) => {
  await signInAs(page, await newMember())
  const greeting = page.locator('[data-greeting]')
  await expect(page.getByRole('heading', { level: 1, name: 'Lan' })).toBeVisible()
  await expect(greeting.locator('[data-avatar]')).toBeVisible()
  await expect(greeting.locator('[data-greeting-line]')).toHaveText(m('home.greetingFirst'))

  const back = await memberWithCoral()
  await page.context().clearCookies()
  await signInAs(page, back)
  await expect(greeting.locator('[data-greeting-line]')).toHaveText(m('home.greetingBack'))

  const today = await memberMidway()
  await page.context().clearCookies()
  await signInAs(page, today)
  await expect(greeting.locator('[data-greeting-line]')).toHaveText(m('home.greetingToday'))
  expect(await greeting.innerText()).not.toMatch(/missed|lost|broke|overdue|deadline|hurry|\blate\b/i)
})

// E06-REQ-08.3, 08.5
test('the chips show stars and days in a row as text, and the card shows the next lesson with its progress and one primary action', async ({
  page,
}) => {
  const who = await memberMidway()
  await signInAs(page, who)

  const chips = page.locator('[data-reef-overlay]')
  // Each chip is a picture and a number. The words are text for assistive technology only.
  await expect(chips.locator('[data-chip="stars"] > span[aria-hidden="true"]')).toHaveText('1')
  await expect(chips.locator('[data-chip="stars"] .sr-only')).toHaveText('1 star')
  await expect(chips.locator('[data-chip="streak"] > span[aria-hidden="true"]')).toHaveText('1')
  await expect(chips.locator('[data-chip="streak"] .sr-only')).toHaveText('1 learning day in a row')
  await expect(chips.locator('[data-chip="streak"] img[src="/rewards/streak.svg"]')).toHaveCount(1)
  await expect(chips.locator('[data-chip="stars"] img[src="/rewards/star.svg"]')).toHaveCount(1)
  // The flame comes first, then the star.
  expect(await precedes(chips.locator('[data-chip="streak"]'), chips.locator('[data-chip="stars"]'))).toBe(true)
  // A solid background keeps the text readable over the artwork.
  for (const kind of ['stars', 'streak']) {
    const alpha = await page.locator(`[data-chip="${kind}"]`).evaluate((el) => getComputedStyle(el).backgroundColor)
    expect(alpha, kind).toMatch(/^rgb\(/)
  }

  const card = page.getByRole('region', { name: SECOND })
  await expect(card.getByRole('heading', { level: 2, name: SECOND })).toBeVisible()
  await expect(
    card.getByText(m('home.progress').replace('{done}', '1').replace('{total}', String(who.activities)), {
      exact: true,
    }),
  ).toBeVisible()
  await expect(card.locator('[data-progress-bar]')).toBeVisible()
  await expect(keepLearning(page)).toHaveAccessibleDescription(SECOND)

  const primary = await page.evaluate(() =>
    [...document.querySelectorAll('a, button')]
      .filter(
        (el) => el.getBoundingClientRect().width > 0 && getComputedStyle(el).backgroundColor === 'rgb(88, 73, 220)',
      )
      .map((el) => el.textContent?.trim()),
  )
  expect(primary).toEqual([m('home.keepLearning')])

  expect(await precedes(page.locator('[data-greeting]'), reefLink(page))).toBe(true)
  expect(await precedes(reefLink(page), keepLearning(page))).toBe(true)

  await reefLink(page).click()
  await expect(page).toHaveURL(/\/ocean$/)
  await page.goBack()
  await keepLearning(page).click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${who.lessonId}/2\\?draw=[0-9a-f-]{36}$`))
})

// E06-REQ-06.3, unchanged by story 6.3
test('after leaving a lesson midway, home names it and keep learning resumes it', async ({ page }) => {
  await signInAs(page, await newMember())
  const id = await lessonId(SECOND)
  await page.goto(`/lessons/${id}`)
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/1$`))
  await player(page, 'ended')
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/2\\?draw=[0-9a-f-]{36}$`))

  await page.goto('/')
  await expect(keepLearning(page)).toHaveAccessibleDescription(SECOND)
  await keepLearning(page).click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/2\\?draw=[0-9a-f-]{36}$`))
})

// E06-REQ-08.4
test('pressing the My Ocean reef lifts bubbles that no keyboard or screen reader can reach', async ({ page }) => {
  await signInAs(page, await memberWithCoral())
  await page.goto('/ocean')
  const press = page.locator('[data-reef-press]')
  const focusable = () =>
    page.evaluate(
      () =>
        document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])').length,
    )
  const before = await focusable()
  await expect(page.locator('[data-burst]')).toHaveCount(0)

  const box = (await press.boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(page.locator('[data-burst]').first()).toBeVisible()
  const facts = await page.evaluate(() =>
    [...document.querySelectorAll('[data-burst]')].map((el) => ({
      hidden: el.closest('[aria-hidden="true"]') !== null,
      tabindex: el.getAttribute('tabindex'),
      role: el.getAttribute('role'),
      pointer: getComputedStyle(el).pointerEvents,
      text: el.textContent,
      anims: el.getAnimations().map((a) => (a as CSSAnimation).animationName),
    })),
  )
  expect(facts.length).toBeGreaterThan(0)
  for (const f of facts)
    expect(f).toEqual({ hidden: true, tabindex: null, role: null, pointer: 'none', text: '', anims: ['bubble-burst'] })
  expect(await focusable()).toBe(before)
  // Pressing the picture opens nothing; the burst clears itself.
  await expect(page).toHaveURL(/\/ocean$/)
  await expect(page.locator('[data-burst]')).toHaveCount(0, { timeout: 5000 })
})

test('with reduced motion a press on the reef lifts no bubbles', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await signInAs(page, await memberWithCoral())
  await page.goto('/ocean')
  const box = (await page.locator('[data-reef-press]').boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await page.waitForTimeout(400)
  await expect(page.locator('[data-burst]')).toHaveCount(0)
  expect(await motion(page)).toEqual([])
})

// E06-REQ-09.1, 09.2
test('home lists each of my courses as a card that opens its map; the Lessons tab holds the full list', async ({
  page,
}) => {
  const who = await newMember()
  const course = (await service.from('courses').select('id').eq('title', COURSE).single()).data!.id as string
  expect((await service.from('course_members').insert({ course_id: course, member_id: who.id })).error).toBeNull()
  await signInAs(page, who)
  const row = page.getByRole('list', { name: m('home.courses') })
  const card = row.getByRole('listitem').filter({ hasText: COURSE })
  await expect(card.getByText(m('courseMap.progress').replace('{done}', '0').replace('{total}', '2'))).toBeVisible()
  // The seed course has a cover, so the card shows it and not a journey backdrop.
  const cover = card.locator('img')
  await expect(cover).toHaveAttribute('alt', '')
  await expect(cover).not.toHaveAttribute('src', /^\/journey\//)
  await expect.poll(() => cover.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  // The row scrolls sideways inside itself, never the page.
  expect(await row.evaluate((el) => getComputedStyle(el).overflowX)).toBe('auto')
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ).toBeLessThanOrEqual(0)

  await card.getByRole('link').click()
  await expect(page).toHaveURL(new RegExp(`/courses/[0-9a-f-]{36}$`))
  // The map's Onda mark leads home; the Lessons tab is on the bar there.
  await page.getByRole('link', { name: m('shell.home') }).click()
  await page
    .getByRole('navigation', { name: m('nav.label') })
    .getByRole('link', { name: m('nav.lessons') })
    .click()
  await expect(page).toHaveURL(/\/lessons$/)

  await expect(page.getByRole('heading', { level: 1, name: m('lessonList.title') })).toBeVisible()
  await searchList(page, 'lessonList', SAMPLE)
  const lesson = page.getByRole('link', { name: new RegExp(SAMPLE) })
  await expect(lesson).toBeVisible()
  await expect(page.getByRole('link', { name: COURSE }).first()).toBeVisible()
  // The tab is the list alone: no reef, no keep-learning action.
  await expect(page.locator('[data-reef]')).toHaveCount(0)
  await expect(keepLearning(page)).toHaveCount(0)

  await lesson.click()
  await expect(page).toHaveURL(/\/lessons\/[0-9a-f-]{36}\/1$/)
})

// E06-REQ-10.1
test('the bottom bar sits on the six screens with the current item marked, and on no lesson, review question or first-run screen', async ({
  page,
}) => {
  const who = await memberMidway()
  await signInAs(page, who)
  const items = ['home', 'explore', 'lessons', 'members'] as const
  // Me is no item of the bar: on it, no item is current.
  const screens: [string, (typeof items)[number] | null][] = [
    ['/', 'home'],
    ['/lessons', 'lessons'],
    ['/review', 'home'],
    ['/members', 'members'],
    ['/profile', null],
    ['/ocean', 'home'],
  ]

  for (const [url, current] of screens) {
    await page.goto(url)
    await expect(bar(page), url).toBeVisible()
    for (const item of items) {
      const link = tab(page, item)
      await expect(link, `${url} ${item}`).toBeVisible()
      if (item === current) await expect(link, `${url} ${item}`).toHaveAttribute('aria-current', 'page')
      else await expect(link, `${url} ${item}`).not.toHaveAttribute('aria-current', /.+/)
      const box = (await link.boundingBox())!
      expect(box.height, `${url} ${item}`).toBeGreaterThanOrEqual(44)
      expect(box.width, `${url} ${item}`).toBeGreaterThanOrEqual(44)
    }
    // A text label, an icon, fixed to the bottom edge.
    expect(await tab(page, 'home').locator('svg').count(), url).toBe(1)
    expect(await bar(page).getByRole('link').count(), url).toBe(items.length)
    await expect(bar(page).locator('[aria-current]'), url).toHaveCount(current ? 1 : 0)
    const viewport = page.viewportSize()!
    const box = (await bar(page).boundingBox())!
    expect(Math.round(box.y + box.height), url).toBe(viewport.height)
    await expect(page.getByRole('navigation'), url).toHaveCount(1)
  }

  // Content scrolls clear of the bar: the end of a long screen sits above it.
  // The list grows as it is scrolled, so a search and a low screen make a long screen with an end.
  const full = page.viewportSize()!
  await page.goto('/lessons')
  await searchList(page, 'lessonList', SECOND)
  await page.setViewportSize({ width: full.width, height: 300 })
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await aboveBar(page, page.locator('main a').last())
  await page.setViewportSize(full)

  // Not inside a lesson, a review question, first run or sign-in.
  await page.goto(`/lessons/${who.lessonId}/2`)
  await expect(page.getByRole('button', { name: m('quiz.check'), exact: true })).toBeVisible()
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await choice(page, 'Which step confused you most').click()
  await check(page).click()
  await expect(
    page.getByRole('status').filter({ hasText: new RegExp(`${m('quiz.correctTitle')}|${m('quiz.wrongTitle')}`) }),
  ).toBeVisible()
  await page.goto('/review')
  await page.locator('main a[href^="/review/"]').first().click()
  await expect(page).toHaveURL(/\/review\/[0-9a-f-]{36}$/)
  await expect(page.getByRole('navigation')).toHaveCount(0)

  await page.context().clearCookies()
  await page.goto('/sign-in')
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await page.goto('/set-password')
  await expect(page.getByRole('navigation')).toHaveCount(0)
})

// E13-REQ-40, 41: the learner is on the left, Mây on the right; the avatar opens Me.
for (const width of [390, 761]) {
  test(`the greeting shows the learner left of Mây, and the avatar link opens Me at ${width} px (E13-REQ-40, 41)`, async ({
    page,
  }) => {
    await signInAs(page, await newMember())
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/')
    const learner = page.locator('[data-greeting] [data-learner]')
    const may = page.locator('[data-greeting] [data-may]')
    const [l, r] = [(await learner.boundingBox())!, (await may.boundingBox())!]
    expect(l.x + l.width).toBeLessThanOrEqual(r.x + 0.5)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    ).toBeLessThanOrEqual(0)
    expect(await bar(page).getByRole('link').allInnerTexts()).toEqual([
      m('nav.home'),
      m('nav.explore'),
      m('nav.lessons'),
      m('nav.members'),
    ])
    await page.locator('[data-learner]').click()
    await expect(page).toHaveURL(/\/profile$/)
    await expect(bar(page).locator('[aria-current]')).toHaveCount(0)
  })
}

// E06-REQ-10.2
test('sign-in, the end of a lesson and My Ocean lead home; back-to-lessons links lead to the Lessons tab', async ({
  page,
}) => {
  const onHome = async () => {
    await expect(page).toHaveURL(/\/$/)
    await expect(page.locator('[data-reef="compact"]')).toBeVisible()
    await expect(keepLearning(page)).toBeVisible()
  }
  await signInAs(page, await newMember())
  await onHome()

  await page.goto('/ocean')
  await page.getByRole('link', { name: m('ocean.start') }).click()
  await onHome()

  const id = await lessonId(SAMPLE)
  await page.goto(`/lessons/${id}`)
  await player(page, 'ended')
  // The first quiz asks one of its two questions.
  await choice(page, 'What went well in the release|Ask "How do you see it').click()
  await check(page).click()
  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await player(page, 'ended')
  await choice(page, 'What got in the way of the deadline').click()
  await check(page).click()
  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await expect(page).toHaveURL(/\/summary$/)

  // E06-REQ-07.2: the summary that earned a coral names it for My Ocean.
  await expect(page.getByRole('link', { name: m('summary.newPiece') })).toHaveAttribute('href', `/ocean?new=${id}`)
  await page.getByRole('link', { name: m('summary.newPiece') }).click()
  await page.getByRole('link', { name: m('ocean.lessons') }).click()
  await onHome()
  // A second Back while the first still loads is aborted, so each one waits for its page.
  await page.goBack()
  await expect(page.getByRole('link', { name: m('ocean.lessons') })).toBeVisible()
  await page.goBack()
  await page.getByRole('link', { name: m('summary.later') }).click()
  await onHome()

  // The course map and the review list still lead to the full list.
  await page.goto('/review')
  await page.getByRole('link', { name: m('review.browse') }).click()
  await expect(page).toHaveURL(/\/lessons$/)
})

// E06-REQ-07.1, 07.4
test('the reef moves: decorative, hidden from assistive technology, slow, and clear of text and controls', async ({
  page,
}) => {
  const who = await memberWithCoral()
  await signInAs(page, who)

  for (const [url, size] of [
    ['/', 'compact'],
    ['/ocean', 'full'],
  ] as const) {
    await page.goto(url)
    const reef = page.locator(`[data-reef="${size}"]`)
    await expect(reef).toBeVisible()
    // Every kind of motion is there: bubbles, sway, light and a fish.
    await expect
      .poll(async () => new Set((await motion(page, `[data-reef="${size}"]`)).map((a) => a.name)))
      .toEqual(new Set(['bubble-rise', 'coral-sway', 'ray-drift', 'fish-swim', 'fish-bob']))
    // Nothing loops faster than a few seconds.
    for (const a of await motion(page, `[data-reef="${size}"]`))
      if (a.iterations === Infinity) expect(a.duration, a.name).toBeGreaterThanOrEqual(4000)

    const facts = await page.evaluate((selector) => {
      const root = document.querySelector(selector)!
      const hidden = root.closest('[aria-hidden="true"]') !== null
      const decor = [...root.querySelectorAll('*')].filter((el) => el.getAnimations().length > 0)
      const text = (root as HTMLElement).innerText.trim()
      const controls = root.querySelectorAll('a, button, input, select, textarea, [tabindex]').length
      const box = root.getBoundingClientRect()
      // Text and controls elsewhere on the screen must not share a pixel with the reef. The two chips on the home
      // reef are the exception, each on its own solid background, and so is the unlabelled link that makes the
      // whole home reef open My Ocean.
      const overlaps = [
        ...document.querySelectorAll('main h1, main h2, main p, main dt, main dd, main li, main a, main button'),
      ]
        .filter(
          (el) =>
            !el.contains(root) &&
            !root.contains(el) &&
            !el.matches('[data-home-reef] > a') &&
            !el.closest('[data-chip]') &&
            !el.closest('[data-reef-overlay]') &&
            !el.contains(document.querySelector('[data-reef-overlay]')),
        )
        .filter((el) => {
          const r = el.getBoundingClientRect()
          return (
            r.width > 0 &&
            r.height > 0 &&
            r.left < box.right - 1 &&
            r.right > box.left + 1 &&
            r.top < box.bottom - 1 &&
            r.bottom > box.top + 1
          )
        })
        .map((el) => el.textContent?.trim().slice(0, 30))
      const stray = decor.filter((el) => getComputedStyle(el).pointerEvents !== 'none' && el.tagName !== 'IMG').length
      return { hidden, decor: decor.length, text, controls, overlaps, stray }
    }, `[data-reef="${size}"]`)
    expect(facts.hidden, url).toBe(true)
    expect(facts.decor, url).toBeGreaterThan(0)
    expect(facts.text, url).toBe('')
    expect(facts.controls, url).toBe(0)
    expect(facts.overlaps, url).toEqual([])
    expect(facts.stray, url).toBe(0)
  }
})

// E06-REQ-07.2
test('from a summary that earned a coral, that coral grows in once; a tampered link grows nothing', async ({
  page,
}) => {
  const who = await memberWithCoral()
  await signInAs(page, who)

  await page.goto(`/ocean?new=${who.lessonId}`)
  await expect(shownSlots(page)).toHaveCount(1)
  const grows = async () => (await motion(page)).filter((a) => a.name === 'coral-grow')
  await expect.poll(async () => (await grows()).length).toBe(1)
  expect((await grows())[0]!.iterations).toBe(1)

  for (const bad of ['nope', '<script>alert(1)</script>', `${who.lessonId}&new=x`, '../../etc']) {
    await page.goto(`/ocean?new=${encodeURIComponent(bad)}`)
    await expect(page.getByRole('heading', { level: 1, name: m('ocean.title') })).toBeVisible()
    await expect(shownSlots(page)).toHaveCount(1)
    expect(await grows(), bad).toEqual([])
    // The value is compared with the member's own lesson ids and never printed into the page.
    expect(await page.locator('main').innerHTML(), bad).not.toContain('alert(1)')
  }

  await page.goto('/ocean')
  expect(await grows()).toEqual([])
})

// E06-REQ-07.3
test('with reduced motion the reef is still and the new coral appears at once', async ({ page }) => {
  const who = await memberWithCoral()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await signInAs(page, who)

  for (const url of ['/', `/ocean?new=${who.lessonId}`]) {
    await page.goto(url)
    await expect(page.locator('[data-reef]')).toBeVisible()
    expect(await motion(page), url).toEqual([])
  }
  const coral = shownSlots(page)
  await expect(coral).toHaveCount(1)
  expect(await coral.evaluate((el) => getComputedStyle(el).opacity)).toBe('1')
})

// E06-REQ-07.5
test('the video and quiz screens carry no reef and no reef motion', async ({ page }) => {
  await signInAs(page, await memberWithCoral())
  const id = await lessonId(SECOND)
  const reefMotion = () =>
    page.evaluate(
      (names) => ({
        reefs: document.querySelectorAll('[data-reef]').length,
        running: document
          .getAnimations()
          .map((a) => (a as CSSAnimation).animationName)
          .filter((n) => names.includes(n)),
      }),
      REEF_MOTION,
    )

  await page.goto(`/lessons/${id}/1`)
  await expect(page.getByRole('group', { name: /^Video:/ })).toBeVisible()
  expect(await reefMotion()).toEqual({ reefs: 0, running: [] })

  await player(page, 'ended')
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/2\\?draw=[0-9a-f-]{36}$`))
  await expect(page.getByRole('button', { name: m('quiz.check'), exact: true })).toBeVisible()
  expect(await reefMotion()).toEqual({ reefs: 0, running: [] })
})

test('the home reef carries no label over the picture and opens My Ocean when pressed', async ({ page }) => {
  await signInAs(page, await memberWithCoral())
  const reef = page.locator('[data-home-reef]')
  await expect(reef.getByText(m('ocean.link'), { exact: true })).toHaveClass(/sr-only/)
  const box = (await reef.boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(page).toHaveURL(/\/ocean$/)
})

// E08-REQ-25: the real screens fit wide displays; below 761 px the bottom bar stays.
test('every real screen fits wide displays: a rail, no sideways scroll, stock sizes (E08-REQ-25)', async ({ page }) => {
  const who = await memberWithCoral()
  await signInAs(page, who)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: m('nav.label') })
  expect((await nav.boundingBox())!.x).toBe(0)
  await expect(nav.getByRole('link', { name: m('nav.home'), exact: true })).toHaveAttribute('aria-current', 'page')
  expect(await nav.getByRole('link').allInnerTexts()).toEqual([
    m('nav.home'),
    m('nav.explore'),
    m('nav.lessons'),
    m('nav.members'),
  ])
  const reef = (await page.locator('[data-home-reef]').boundingBox())!
  const card = (await page.getByRole('link', { name: m('home.keepLearning'), exact: true }).boundingBox())!
  expect(reef.y + reef.height).toBeLessThanOrEqual(800)
  expect(card.y + card.height).toBeLessThanOrEqual(800)
  for (const path of ['/', '/lessons', '/review', '/ocean', '/profile', '/language', '/privacy']) {
    for (const width of [761, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
        `${path} ${width}`,
      ).toBeLessThanOrEqual(0)
      const sizes = await page.evaluate(() => [
        ...new Set(
          [...document.querySelectorAll('main *')]
            .filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim()))
            .map((e) => getComputedStyle(e).fontSize),
        ),
      ])
      for (const size of sizes) expect(['14px', '16px', '18px', '20px'], `${path} ${width}`).toContain(size)
    }
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const bar = (await nav.boundingBox())!
  expect(bar.y + bar.height).toBeGreaterThanOrEqual(843)
})
