import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed, seedAccounts } from '@/supabase/seed'
import { service } from '@/tests/support/onda-db'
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

const OPEN = 'Asking better questions'
const INVITED = 'Team onboarding'
const RETIRED = 'Retired catalogue'

const courseId = async (title: string) =>
  (await service.from('courses').select('id').eq('title', title).single()).data!.id as string

test.describe('Explore (E13-REQ-30, 31)', () => {
  test('Lan finds her invited course and the open ones, not the unpublished one; search, cover, map link and the bar', async ({
    page,
  }) => {
    await signInAs(page, seedAccounts.member)
    await page
      .getByRole('navigation', { name: m('nav.label') })
      .getByRole('link', { name: m('nav.explore'), exact: true })
      .click()
    await expect(page).toHaveURL(/\/explore$/)
    await expect(
      page.getByRole('navigation', { name: m('nav.label') }).getByRole('link', { name: m('nav.explore'), exact: true }),
    ).toHaveAttribute('aria-current', 'page')
    await expect(page.getByRole('heading', { level: 1, name: m('explore.title') })).toBeVisible()
    await searchList(page, 'explore', INVITED)
    await expect(page.getByRole('link', { name: new RegExp(INVITED) })).toBeVisible()
    const search = page.getByRole('searchbox', { name: m('explore.search') })
    await search.fill(RETIRED)
    await expect(page.getByText(m('explore.noMatch'))).toBeVisible()
    await searchList(page, 'explore', OPEN)

    // The cover of the course that has one is an image that loads.
    const cover = page.getByRole('link', { name: new RegExp(OPEN) }).locator('img')
    await expect(cover).toBeVisible()
    await expect(cover).not.toHaveAttribute('src', /\/journey\//)
    // It loads lazily, and rows of earlier runs can push it below the screen.
    await cover.scrollIntoViewIfNeeded()
    await expect.poll(() => cover.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)

    await search.fill('team')
    await expect(page.getByRole('link', { name: new RegExp(INVITED) })).toBeVisible()
    await expect(page.getByRole('link', { name: new RegExp(OPEN) })).toHaveCount(0)
    await search.fill('zzzz')
    await expect(page.getByText(m('explore.noMatch'))).toBeVisible()

    await searchList(page, 'explore', OPEN)
    await page.getByRole('link', { name: new RegExp(OPEN) }).click()
    await expect(page).toHaveURL(new RegExp(`/courses/${await courseId(OPEN)}$`))
  })

  for (const width of [390, 761]) {
    test(`at ${width} px nothing scrolls sideways and text keeps the type scale`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await signInAs(page, seedAccounts.member)
      await page.goto('/explore')
      await expect(page.getByRole('heading', { level: 1, name: m('explore.title') })).toBeVisible()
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
})
