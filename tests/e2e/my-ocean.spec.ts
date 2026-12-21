import { expect, test, type Page } from '@playwright/test'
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
  await expect(page).toHaveURL(/\/$/)
}

const player = async (page: Page, event: 'ready' | 'ended') => {
  await page.waitForFunction(() => Reflect.get(window, '__ondaPlayer') !== undefined)
  await page.evaluate((e) => Reflect.get(window, '__ondaPlayer')[e](), event)
}
const choice = (page: Page, text: string) => page.getByRole('button', { name: new RegExp(text) })
const check = (page: Page) => page.getByRole('button', { name: m('quiz.check'), exact: true })

// Finishes the four activities of the sample lesson from the first one.
async function finishSample(page: Page) {
  await page.goto('/lessons')
  await page.getByRole('link', { name: new RegExp(SAMPLE) }).click()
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
}

const rewardLine = (page: Page, label: string) => page.getByRole('listitem').filter({ hasText: label })

test('a first lesson: separate reward lines, then one coral and the sentence that names the lesson (E06-REQ-04.1, 03.1, 03.2, 03.3)', async ({ page }) => {
  await signIn(page, await newMember())
  await finishSample(page)

  await expect(rewardLine(page, m('summary.rewardDaily'))).toContainText('+1 star')
  await expect(rewardLine(page, m('summary.rewardLesson'))).toContainText('+3 stars')
  await expect(page.getByRole('listitem').filter({ hasText: /Streak bonus/ })).toHaveCount(0)
  await expect(page.getByRole('listitem')).toHaveCount(2)

  await page.getByRole('link', { name: m('summary.ocean') }).click()
  // The summary link names the lesson, so its coral grows in (E06-REQ-07.2).
  await expect(page).toHaveURL(/\/ocean(\?new=[0-9a-f-]{36})?$/)
  await expect(page.getByRole('heading', { level: 1, name: m('ocean.title') })).toBeVisible()
  await expect(page.getByText(m('ocean.audience'))).toBeVisible()
  await expect(page.getByText(m('ocean.changed').replace('{title}', SAMPLE))).toBeVisible()
  await expect(page.locator('main img[src^="/my-ocean/"]')).toHaveCount(1)
  await expect(page.locator('main img[src^="/my-ocean/"]').first()).toHaveAttribute('alt', '')
  // The numbers are secondary and labelled in text.
  await expect(page.locator('dt', { hasText: m('ocean.corals') }).locator('xpath=following-sibling::dd')).toHaveText('1')
  await expect(page.locator('dt', { hasText: m('ocean.stars') }).locator('xpath=following-sibling::dd')).toHaveText('4')
  await expect(page.locator('dt', { hasText: m('ocean.streak') }).locator('xpath=following-sibling::dd')).toHaveText('1 day')
  await expect(page.getByText(m('ocean.welcomeBack'))).toHaveCount(0)
})

test('answering the lesson again earns nothing new: its summary lists no reward (E06-REQ-04.1)', async ({ page }) => {
  await signIn(page, await newMember())
  await finishSample(page)
  const summary = page.url()
  await page.goto(summary.replace('/summary', '/2'))
  await choice(page, 'What went well in the release').click()
  await check(page).click()
  await expect(page.getByText(m('quiz.correctTitle'))).toBeVisible()
  await page.goto(summary)
  await expect(page.getByRole('heading', { level: 1 })).toContainText(SAMPLE)
  await expect(page.getByRole('listitem')).toHaveCount(0)
  await expect(page.getByText(m('summary.rewardsTitle'))).toHaveCount(0)
})

test('no completed lesson: My Ocean invites the member to a first lesson (E06-REQ-03.4)', async ({ page }) => {
  await signIn(page, await newMember())
  await page.goto('/ocean')
  await expect(page.getByText(m('ocean.emptyTitle'))).toBeVisible()
  await expect(page.locator('main img[src^="/my-ocean/"]')).toHaveCount(0)
  await page.getByRole('link', { name: m('ocean.start') }).click()
  await expect(page).toHaveURL(/\/$/)
})

test('lessons to My Ocean and back works by keyboard (E06-REQ-05.1)', async ({ page }) => {
  await signIn(page, await newMember())
  const link = page.getByRole('link', { name: m('ocean.link'), exact: true })
  await link.focus()
  await expect(link).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/ocean$/)
  const back = page.getByRole('link', { name: m('ocean.start') })
  await back.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/$/)
  await link.click()
  await expect(page.getByRole('heading', { level: 1, name: m('ocean.title') })).toBeVisible()
})

test('after a break the member is welcomed back with nothing taken away and no pressure (E06-REQ-02.5, 03.4)', async ({ page }) => {
  const who = await newMember()
  const lesson = (await service.from('lessons').select('id, lesson_activities(id)').eq('title', SAMPLE).single()).data!
  const longAgo = new Date(Date.now() - 9 * 86_400_000).toISOString()
  const rows = lesson.lesson_activities.map((a) => ({ member_id: who.id, activity_id: a.id, lesson_id: lesson.id, created_at: longAgo }))
  const stored = await service.from('activity_progress').insert(rows)
  expect(stored.error).toBeNull()

  await signIn(page, who)
  await page.goto('/ocean')
  await expect(page.getByText(m('ocean.welcomeBack'))).toBeVisible()
  await expect(page.locator('main img[src^="/my-ocean/"]')).toHaveCount(1)
  await expect(page.locator('dt', { hasText: m('ocean.stars') }).locator('xpath=following-sibling::dd')).toHaveText('4')
  await expect(page.locator('dt', { hasText: m('ocean.streak') }).locator('xpath=following-sibling::dd')).toHaveText('0 days')
  await expect(page.getByRole('main')).not.toContainText(/lost|broke|missed|hurry|expires|countdown/i)
})
