import { expect, test, type Page } from '@playwright/test'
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

const player = async (page: Page, event: 'ready' | 'ended') => {
  await page.waitForFunction(() => Reflect.get(window, '__ondaPlayer') !== undefined)
  await page.evaluate((e) => Reflect.get(window, '__ondaPlayer')[e](), event)
}
const choice = (page: Page, text: string) => page.getByRole('button', { name: new RegExp(text) })
const check = (page: Page) => page.getByRole('button', { name: m('quiz.check'), exact: true })

// Finishes the four activities of the sample lesson from the first one. The last answer is wrong at first: it completes the
// lesson, and the retry comes after the completion.
async function finishSample(page: Page) {
  await page.goto('/lessons')
  await searchList(page, 'lessonList', SAMPLE)
  await page.getByRole('link', { name: new RegExp(SAMPLE) }).click()
  await player(page, 'ended')
  // The first quiz asks one of its two questions.
  await choice(page, 'What went well in the release|Move on to the next topic').click()
  await check(page).click()
  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await player(page, 'ended')
  await choice(page, 'Will you meet the next one').click()
  await check(page).click()
  await page.getByRole('button', { name: m('quiz.tryAgain') }).click()
  await choice(page, 'What got in the way of the deadline').click()
  await check(page).click()
  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await expect(page).toHaveURL(/\/summary$/)
}

const rewardLine = (page: Page, label: string) => page.getByRole('listitem').filter({ hasText: label })

test('a first lesson with a retried last answer: separate reward lines, then one reef piece and the sentence that names the lesson (E06-REQ-04.1, 03.1, 03.2, 03.3)', async ({
  page,
}) => {
  await signInAs(page, await newMember())
  await finishSample(page)

  await expect(rewardLine(page, m('summary.rewardDaily'))).toContainText('+1 star')
  await expect(rewardLine(page, m('summary.rewardLesson'))).toContainText('+3 stars')
  await expect(page.getByRole('listitem').filter({ hasText: /Streak bonus/ })).toHaveCount(0)
  await expect(page.getByRole('listitem')).toHaveCount(2)

  await page.getByRole('link', { name: m('summary.newPiece') }).click()
  // The summary link names the lesson, so its piece grows in (E06-REQ-07.2).
  await expect(page).toHaveURL(/\/ocean\?new=[0-9a-f-]{36}$/)
  await expect(page.getByRole('heading', { level: 1, name: m('ocean.title') })).toBeVisible()
  await expect(page.getByText(m('ocean.changed').replace('{title}', SAMPLE))).toBeVisible()
  // One slot shows, and it is the first, a coral. The grow-in runs once, from that piece.
  await expect(shownSlots(page)).toHaveCount(1)
  await expect(shownSlots(page)).toHaveAttribute('data-slot', '1')
  await expect(page.locator('[data-reef="full"] [data-slot][data-grow]')).toHaveAttribute('data-slot', '1')
  await expect
    .poll(() =>
      page.evaluate(() =>
        document
          .querySelector('[data-reef]')!
          .getAnimations({ subtree: true })
          .filter((a) => (a as CSSAnimation).animationName === 'coral-grow')
          .map((a) => a.effect!.getTiming().iterations),
      ),
    )
    .toEqual([1])
  // Finished islands appear only after a first island is full.
  await expect(page.locator('[data-finished-island]')).toHaveCount(0)
  // The numbers are chips on the reef, each labelled in text.
  await expect(page.locator('[data-chip="pieces"]')).toHaveText(`${m('ocean.pieces')}: 1`)
  await expect(page.locator('[data-chip="stars"] .sr-only')).toHaveText('4 stars')
  await expect(page.locator('[data-chip="streak"] .sr-only')).toHaveText('1 learning day in a row')
  await expect(page.getByText(m('ocean.welcomeBack'))).toHaveCount(0)

  // The same island, with the same single piece, is the home picture.
  await page.goto('/')
  await expect(page.locator('[data-reef="compact"]')).toBeVisible()
  await expect(shownSlots(page)).toHaveCount(1)
  await expect(shownSlots(page)).toHaveAttribute('data-slot', '1')
  await expect(page.locator('[data-reef="compact"] [data-slot][data-grow]')).toHaveCount(0)
})

test('lessons to My Ocean and back works by keyboard (E06-REQ-05.1)', async ({ page }) => {
  await signInAs(page, await newMember())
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
