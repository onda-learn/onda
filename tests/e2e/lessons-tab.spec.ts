import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed, seedAccounts } from '@/supabase/seed'
import { signInAs } from '@/tests/support/sign-in'

type Messages = Record<string, Record<string, string>>
const en = JSON.parse(readFileSync('messages/en.json', 'utf8')) as Messages

test.use({ locale: 'en', extraHTTPHeaders: { 'Accept-Language': 'en' } })
test.beforeAll(async () => {
  await seed()
})

const lessonLink = (page: Page, name: string) =>
  page
    .getByRole('link', { name, exact: false })
    .filter({ has: page.locator('span') })
    .first()

// E13-REQ-33
test('a course member finds lessons with readable course names, a lesson of an unpublished course without one', async ({
  page,
}) => {
  await signInAs(page, seedAccounts.member)
  await page.goto('/lessons')
  await expect(page.getByRole('heading', { level: 1, name: en.lessonList!.title })).toBeVisible()
  await expect(lessonLink(page, 'Welcome to the team')).toBeVisible()
  const retired = page.getByRole('listitem').filter({ has: lessonLink(page, 'A retired topic') })
  await expect(retired).toHaveCount(1)
  await expect(retired).not.toContainText('Retired catalogue')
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
// E13-REQ-34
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
