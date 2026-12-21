import { expect, test, type Locator, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed } from '@/supabase/seed'
import { service, update } from '@/tests/support/onda-db'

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

async function signIn(page: Page, who: { email: string; password: string }) {
  await page.goto('/sign-in')
  await page.getByLabel(m('signIn.email')).fill(who.email)
  await page.getByLabel(m('signIn.password')).fill(who.password)
  await page.getByRole('button', { name: m('signIn.submit') }).click()
  await expect(page).toHaveURL(/\/lessons$/)
}

const lessonId = async (title: string) => (await service.from('lessons').select('id').eq('title', title).single()).data!.id as string

// A member whose records finish the sample lesson long ago: one coral, no streak.
async function memberWithCoral() {
  const who = await newMember()
  const lesson = (await service.from('lessons').select('id, lesson_activities(id)').eq('title', SAMPLE).single()).data!
  const longAgo = new Date(Date.now() - 9 * 86_400_000).toISOString()
  const rows = lesson.lesson_activities.map((a) => ({ member_id: who.id, activity_id: a.id, lesson_id: lesson.id, created_at: longAgo }))
  expect((await service.from('activity_progress').insert(rows)).error).toBeNull()
  return { ...who, lessonId: lesson.id as string }
}

const player = async (page: Page, event: 'ready' | 'ended') => {
  await page.waitForFunction(() => Reflect.get(window, '__ondaPlayer') !== undefined)
  await page.evaluate((e) => Reflect.get(window, '__ondaPlayer')[e](), event)
}
const choice = (page: Page, text: string) => page.getByRole('button', { name: new RegExp(text) })
const check = (page: Page) => page.getByRole('button', { name: m('quiz.check'), exact: true })

const reefLink = (page: Page) => page.getByRole('link', { name: m('ocean.link'), exact: true })
const keepLearning = (page: Page) => page.getByRole('link', { name: m('home.keepLearning'), exact: true })
const lessonLink = (page: Page, title: string) => page.getByRole('link', { name: new RegExp(title) })

// True when `a` comes before `b` in the document, which is the reading order of a screen reader.
const precedes = async (a: Locator, b: Locator) => a.evaluate((x, y) => !!(x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING), await b.elementHandle())

const motion = (page: Page, root = '[data-reef]') =>
  page.evaluate((selector) => {
    const reef = document.querySelector(selector)
    return (reef?.getAnimations({ subtree: true }) ?? []).map((a) => {
      const timing = a.effect!.getTiming()
      return { name: (a as CSSAnimation).animationName, duration: Number(timing.duration), iterations: timing.iterations }
    })
  }, root)

// E06-REQ-06.1, 06.2, 06.4
test('home shows the reef, the keep-learning action and the list in that order; a lesson is one tap away', async ({ page }) => {
  await signIn(page, await newMember())
  await expect(page.locator('[data-reef="compact"]')).toBeVisible()
  await expect(reefLink(page)).toBeVisible()
  await expect(keepLearning(page)).toBeVisible()
  // With nothing started, the target is the first unfinished lesson in list order.
  await expect(keepLearning(page)).toHaveAccessibleDescription(SAMPLE)
  await expect(page.getByRole('heading', { level: 1, name: m('lessonList.title') })).toBeVisible()

  expect(await precedes(reefLink(page), keepLearning(page))).toBe(true)
  expect(await precedes(keepLearning(page), lessonLink(page, SAMPLE))).toBe(true)
  const y = async (l: Locator) => (await l.boundingBox())!.y
  expect(await y(reefLink(page))).toBeLessThan(await y(keepLearning(page)))
  expect(await y(keepLearning(page))).toBeLessThan(await y(lessonLink(page, SAMPLE)))

  // The star total and the streak sit in the compact reef, each with a text label.
  const card = page.locator('[data-reef="compact"]').locator('xpath=ancestor::*[@data-home-reef]')
  await expect(card.locator('dt', { hasText: m('ocean.stars') }).locator('xpath=following-sibling::dd')).toHaveText('0')
  await expect(card.locator('dt', { hasText: m('ocean.streak') }).locator('xpath=following-sibling::dd')).toHaveText('0 days')
  await expect(card.locator('[data-avatar]')).toBeVisible()

  await reefLink(page).click()
  await expect(page).toHaveURL(/\/ocean$/)
  await page.goBack()

  await lessonLink(page, SAMPLE).click()
  await expect(page).toHaveURL(/\/lessons\/[0-9a-f-]{36}\/1$/)
})

// E06-REQ-06.3
test('after leaving a lesson midway, home names it and keep learning resumes it', async ({ page }) => {
  await signIn(page, await newMember())
  const id = await lessonId(SECOND)
  await page.goto(`/lessons/${id}`)
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/1$`))
  await player(page, 'ended')
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/2$`))

  await page.goto('/lessons')
  await expect(keepLearning(page)).toHaveAccessibleDescription(SECOND)
  await keepLearning(page).click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/2$`))
})

// E06-REQ-06.3
test('with every lesson finished there is no action, and a sentence says so', async ({ page }) => {
  const who = await newMember()
  const lessons = (await service.from('lessons').select('id, lesson_activities(id)').eq('status', 'published').eq('is_deleted', false)).data!
  const rows = lessons.flatMap((l) => l.lesson_activities.map((a) => ({ member_id: who.id, activity_id: a.id, lesson_id: l.id })))
  expect((await service.from('activity_progress').insert(rows)).error).toBeNull()
  await signIn(page, who)
  await expect(keepLearning(page)).toHaveCount(0)
  await expect(page.getByText(m('home.allDone'))).toBeVisible()
  await expect(lessonLink(page, SAMPLE)).toBeVisible()
})

// E06-REQ-06.5
test('sign-in, the root, the lesson summary and the header link all lead to home', async ({ page }) => {
  const onHome = async () => {
    await expect(page).toHaveURL(/\/lessons$/)
    await expect(page.locator('[data-reef="compact"]')).toBeVisible()
    await expect(keepLearning(page)).toBeVisible()
  }
  await signIn(page, await newMember())
  await onHome()

  await page.goto('/')
  await onHome()

  await page.goto('/ocean')
  await page.getByRole('link', { name: m('shell.lessons'), exact: true }).click()
  await onHome()

  await page.goto('/profile')
  await page.getByRole('link', { name: m('shell.lessons'), exact: true }).click()
  await onHome()

  const id = await lessonId(SAMPLE)
  await page.goto(`/lessons/${id}`)
  await player(page, 'ended')
  await choice(page, 'What went well in the release').click()
  await check(page).click()
  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await choice(page, 'Move on to the next topic').click()
  await check(page).click()
  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await player(page, 'ended')
  await choice(page, 'What got in the way of the deadline').click()
  await check(page).click()
  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await expect(page).toHaveURL(/\/summary$/)

  // E06-REQ-07.2: the summary that earned a coral names it for My Ocean.
  await expect(page.getByRole('link', { name: m('summary.ocean') })).toHaveAttribute('href', `/ocean?new=${id}`)
  await page.getByRole('link', { name: m('summary.back') }).click()
  await onHome()
})

// E06-REQ-07.1, 07.4
test('the reef moves: decorative, hidden from assistive technology, slow, and clear of text and controls', async ({ page }) => {
  const who = await memberWithCoral()
  await signIn(page, who)

  for (const [url, size] of [['/lessons', 'compact'], ['/ocean', 'full']] as const) {
    await page.goto(url)
    const reef = page.locator(`[data-reef="${size}"]`)
    await expect(reef).toBeVisible()
    // Every kind of motion is there: bubbles, sway, light and a fish.
    await expect.poll(async () => new Set((await motion(page, `[data-reef="${size}"]`)).map((a) => a.name))).toEqual(new Set(['bubble-rise', 'coral-sway', 'ray-drift', 'fish-swim']))
    // Nothing loops faster than a few seconds.
    for (const a of await motion(page, `[data-reef="${size}"]`)) if (a.iterations === Infinity) expect(a.duration, a.name).toBeGreaterThanOrEqual(4000)

    const facts = await page.evaluate((selector) => {
      const root = document.querySelector(selector)!
      const hidden = root.closest('[aria-hidden="true"]') !== null
      const decor = [...root.querySelectorAll('*')].filter((el) => el.getAnimations().length > 0)
      const text = (root as HTMLElement).innerText.trim()
      const controls = root.querySelectorAll('a, button, input, select, textarea, [tabindex]').length
      const box = root.getBoundingClientRect()
      // Text and controls elsewhere on the screen must not share a pixel with the reef.
      const overlaps = [...document.querySelectorAll('main h1, main h2, main p, main dt, main dd, main li, main a, main button')]
        .filter((el) => !el.contains(root) && !root.contains(el))
        .filter((el) => {
          const r = el.getBoundingClientRect()
          return r.width > 0 && r.height > 0 && r.left < box.right - 1 && r.right > box.left + 1 && r.top < box.bottom - 1 && r.bottom > box.top + 1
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
test('from a summary that earned a coral, that coral grows in once; a tampered link grows nothing', async ({ page }) => {
  const who = await memberWithCoral()
  await signIn(page, who)

  await page.goto(`/ocean?new=${who.lessonId}`)
  await expect(page.locator('main img[src^="/my-ocean/"]')).toHaveCount(1)
  const grows = async () => (await motion(page)).filter((a) => a.name === 'coral-grow')
  await expect.poll(async () => (await grows()).length).toBe(1)
  expect((await grows())[0]!.iterations).toBe(1)

  for (const bad of ['nope', '<script>alert(1)</script>', `${who.lessonId}&new=x`, '../../etc']) {
    await page.goto(`/ocean?new=${encodeURIComponent(bad)}`)
    await expect(page.getByRole('heading', { level: 1, name: m('ocean.title') })).toBeVisible()
    await expect(page.locator('main img[src^="/my-ocean/"]')).toHaveCount(1)
    expect(await grows(), bad).toEqual([])
    expect(await page.content()).not.toContain('alert(1)')
  }

  await page.goto('/ocean')
  expect(await grows()).toEqual([])
})

// E06-REQ-07.3
test('with reduced motion the reef is still and the new coral appears at once', async ({ page }) => {
  const who = await memberWithCoral()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await signIn(page, who)

  for (const url of ['/lessons', `/ocean?new=${who.lessonId}`]) {
    await page.goto(url)
    await expect(page.locator('[data-reef]')).toBeVisible()
    expect(await motion(page), url).toEqual([])
  }
  const coral = page.locator('[data-reef] img[src^="/my-ocean/"]').first()
  await expect(coral).toBeVisible()
  expect(await coral.evaluate((img) => getComputedStyle(img.parentElement!).opacity)).toBe('1')
})

// E06-REQ-07.5
test('the video and quiz screens carry no reef and no reef motion', async ({ page }) => {
  await signIn(page, await memberWithCoral())
  const id = await lessonId(SECOND)
  const reefMotion = () =>
    page.evaluate(() => ({
      reefs: document.querySelectorAll('[data-reef]').length,
      running: document.getAnimations().map((a) => (a as CSSAnimation).animationName).filter((n) => ['bubble-rise', 'coral-sway', 'ray-drift', 'fish-swim', 'coral-grow'].includes(n)),
    }))

  await page.goto(`/lessons/${id}/1`)
  await expect(page.getByRole('group', { name: /^Video:/ })).toBeVisible()
  expect(await reefMotion()).toEqual({ reefs: 0, running: [] })

  await player(page, 'ended')
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/2$`))
  await expect(page.getByRole('button', { name: m('quiz.check'), exact: true })).toBeVisible()
  expect(await reefMotion()).toEqual({ reefs: 0, running: [] })
})
