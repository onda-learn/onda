import { expect, test, type Browser, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed } from '@/supabase/seed'
import { service, update } from '@/tests/support/onda-db'

// Brand screenshots for docs/brand/screens/. Run: ONDA_SCREENSHOTS=1 npx playwright test screenshots --project=phone
test.skip(!process.env.ONDA_SCREENSHOTS, 'set ONDA_SCREENSHOTS=1')
test.use({ locale: 'en', extraHTTPHeaders: { 'Accept-Language': 'en' }, viewport: { width: 390, height: 844 } })
test.beforeAll(async () => {
  await seed()
})

type Messages = Record<string, Record<string, string>>
const en = JSON.parse(readFileSync('messages/en.json', 'utf8')) as Messages
const m = (key: string) => {
  const [group, name] = key.split('.')
  return en[group!]![name!]!
}
const OUT = 'docs/brand/screens'
const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true })

async function member() {
  const email = `shots-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  await update('members', { id: created.data.user.id }, { display_name: 'Lan' })
  return { email, password }
}

async function signIn(page: Page, who: { email: string; password: string }) {
  await page.goto('/sign-in')
  await page.getByLabel(m('signIn.email')).fill(who.email)
  await page.getByLabel(m('signIn.password')).fill(who.password)
  await page.getByRole('button', { name: m('signIn.submit') }).click()
  await expect(page).toHaveURL(/\/$/)
}

const choice = (page: Page, text: string) => page.getByRole('button', { name: new RegExp(text) })
const check = (page: Page) => page.getByRole('button', { name: m('quiz.check'), exact: true })
const player = async (page: Page, event: 'ready' | 'ended') => {
  await page.waitForFunction(() => Reflect.get(window, '__ondaPlayer') !== undefined)
  await page.evaluate((e) => Reflect.get(window, '__ondaPlayer')[e](), event)
}

async function visit(browser: Browser, baseURL: string, locale: 'en' | 'vi', width: number, name: string) {
  const context = await browser.newContext({ baseURL, locale, extraHTTPHeaders: { 'Accept-Language': locale }, viewport: { width, height: 844 } })
  const page = await context.newPage()
  await page.goto('/sign-in')
  await shot(page, `sign-in-${locale}-${width}`)
  const who = await member()
  await page.getByLabel(locale === 'en' ? m('signIn.email') : 'Email').fill(who.email)
  await page.getByLabel(locale === 'en' ? m('signIn.password') : 'Mật khẩu').fill(who.password)
  await page.locator('form button[type=submit]').click()
  await expect(page).toHaveURL(/\/$/)
  if (locale === 'vi' && width === 320) await shot(page, 'home-vi-320')
  const id = (await service.from('lessons').select('id').eq('title', 'Open and closed questions').single()).data!.id as string
  await page.goto(`/lessons/${id}/2`)
  await page.locator('[role=group] button').first().click()
  await shot(page, `${name}-${locale}-${width}`)
  await context.close()
}

test('capture brand screens', async ({ page, browser, baseURL }) => {
  test.setTimeout(180_000)
  await page.goto('/sign-in')
  await shot(page, 'sign-in')
  const who = await member()
  await signIn(page, who)

  // Empty review, before any attempt exists.
  await page.goto('/review')
  await expect(page.getByText(m('review.emptyTitle'))).toBeVisible()
  await shot(page, 'review-empty')

  await page.goto('/profile')
  await shot(page, 'profile')

  await page.goto('/lessons')
  await page.getByRole('link', { name: /Open and closed questions/ }).click()
  await player(page, 'ready')
  await shot(page, 'video')
  await player(page, 'ended')
  await expect(page.getByRole('heading', { level: 1, name: 'Which one is an open question?' })).toBeFocused()
  await shot(page, 'quiz-unanswered')

  await choice(page, 'Did the release go well').click()
  await check(page).click()
  await expect(page.getByText(m('quiz.rowWrong'))).toBeVisible()
  await shot(page, 'quiz-wrong')
  await page.getByRole('button', { name: m('quiz.tryAgain') }).click()
  await choice(page, 'What went well in the release').click()
  await check(page).click()
  await expect(page.getByText(m('quiz.correctTitle'))).toBeVisible()
  await shot(page, 'quiz-correct')

  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await choice(page, 'Move on to the next topic').click()
  await check(page).click()
  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await player(page, 'ended')
  await choice(page, 'What got in the way of the deadline').click()
  await check(page).click()
  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await expect(page).toHaveURL(/\/summary$/)
  await shot(page, 'summary')

  await page.getByRole('link', { name: m('summary.ocean') }).click()
  await expect(page.getByRole('heading', { level: 1, name: m('ocean.title') })).toBeVisible()
  // The new coral grows in first; shoot the finished reef.
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)))
  await shot(page, 'my-ocean')
  await page.goBack()

  await page.getByRole('link', { name: m('summary.back') }).click()
  // The home page, with the coral this member just earned and the action naming the next lesson.
  await expect(page.getByRole('link', { name: m('home.keepLearning'), exact: true })).toBeVisible()
  await shot(page, 'home')
  await page.getByRole('navigation', { name: m('nav.label') }).getByRole('link', { name: m('nav.lessons') }).click()
  await expect(page.getByRole('heading', { level: 1, name: m('lessonList.title') })).toBeVisible()
  await shot(page, 'lesson-list')
  await page.getByRole('region', { name: 'Asking better questions' }).getByRole('link', { name: m('lessonList.openMap') }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Asking better questions' })).toBeVisible()
  await shot(page, 'course-map')

  for (const width of [320, 1200]) await visit(browser, baseURL!, 'en', width, 'quiz')
  await visit(browser, baseURL!, 'vi', 390, 'quiz')
  await visit(browser, baseURL!, 'vi', 320, 'quiz')
})
