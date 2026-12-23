import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed, seedAccounts } from '@/supabase/seed'
import { service, update } from '@/tests/support/onda-db'
import { signInAs } from '@/tests/support/sign-in'

type Messages = Record<string, Record<string, string>>
const en = JSON.parse(readFileSync('messages/en.json', 'utf8')) as Messages

test.use({ locale: 'en', extraHTTPHeaders: { 'Accept-Language': 'en' } })
test.beforeAll(async () => {
  await seed()
})

// A member of no invited course.
async function newMember() {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  await update('members', { id: created.data.user.id }, { display_name: 'Lan' })
  return { email, password }
}

const lessonLink = (page: Page, name: string) =>
  page
    .getByRole('link', { name, exact: false })
    .filter({ has: page.locator('span') })
    .first()
const search = (page: Page) => page.getByRole('searchbox', { name: en.lessonList!.search })

// E13-REQ-33
test('a course member finds the invited course’s lesson with the course name, and a retired lesson is absent', async ({
  page,
}) => {
  await signInAs(page, seedAccounts.member)
  await page.goto('/lessons')
  await expect(page.getByRole('heading', { level: 1, name: en.lessonList!.title })).toBeVisible()
  await expect(lessonLink(page, 'Welcome to the team')).toBeVisible()
  await expect(page.getByText('A retired topic')).toHaveCount(0)
  await expect(
    page.getByRole('navigation', { name: en.nav!.label }).getByRole('link', { name: en.nav!.lessons, exact: true }),
  ).toHaveAttribute('aria-current', 'page')

  const card = page
    .getByRole('listitem')
    .filter({ has: lessonLink(page, 'Welcome to the team') })
    .first()
  await card.getByRole('link', { name: 'Team onboarding' }).click()
  await expect(page).toHaveURL(/\/courses\/[0-9a-f-]{36}$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Team onboarding' })).toBeVisible()
})

// E13-REQ-33
test('a member outside the invited course does not see its lesson', async ({ page }) => {
  await signInAs(page, await newMember())
  await page.goto('/lessons')
  await expect(page.getByRole('heading', { level: 1, name: en.lessonList!.title })).toBeVisible()
  await expect(page.getByText('Welcome to the team')).toHaveCount(0)
  await expect(page.getByText('Team onboarding')).toHaveCount(0)
})

// E13-REQ-34
test('the search narrows the list, ignores accents, and says when nothing matches', async ({ page }) => {
  await signInAs(page, seedAccounts.member)
  await page.goto('/lessons')
  const items = page
    .locator('main > ul > li, main ul.flex-col > li')
    .filter({ has: page.locator('a[href^="/lessons/"]') })
  const before = await items.count()
  expect(before).toBeGreaterThan(1)
  await search(page).fill('WELCÓME to the')
  await expect(items).toHaveCount(1)
  await expect(lessonLink(page, 'Welcome to the team')).toBeVisible()
  await search(page).fill('zzzz')
  await expect(page.getByText(en.lessonList!.noMatch!)).toBeVisible()
  await expect(items).toHaveCount(0)
  await search(page).fill('')
  await expect(items).toHaveCount(before)
})

for (const width of [390, 761]) {
  test(`the list fits ${width}px: no sideways scroll, only the four font sizes`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await signInAs(page, seedAccounts.member)
    await page.goto('/lessons')
    await expect(page.getByRole('heading', { level: 1, name: en.lessonList!.title })).toBeVisible()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    ).toBeLessThanOrEqual(0)
    const sizes = await page.evaluate(() => [
      ...new Set(
        [...document.querySelectorAll('main *')]
          .filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim()))
          .map((e) => getComputedStyle(e).fontSize),
      ),
    ])
    for (const size of sizes) expect(['14px', '16px', '18px', '20px']).toContain(size)
  })
}
