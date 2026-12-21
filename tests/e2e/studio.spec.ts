import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { screens } from '../../app/studio/screens'

// Runs against `next dev`: the studio is absent from the production build.
const messages = (lang: string) => JSON.parse(readFileSync(`messages/${lang}.json`, 'utf8'))

test.beforeEach(async ({ page }) => {
  // No mock may need the network.
  await page.route('**/*', (route) =>
    new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort(),
  )
})

test('the hub lists every mock and each of its states', async ({ page }) => {
  await page.goto('/studio')
  for (const s of screens) {
    for (const state of s.states) {
      await expect(page.locator(`a[href="/studio/${s.slug}?state=${state}"]`), `${s.slug}:${state}`).toBeVisible()
    }
  }
})

for (const s of screens) {
  for (const state of s.states) {
    test(`${s.slug} ?state=${state} renders without errors or horizontal scroll`, async ({ page }) => {
      const errors: string[] = []
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
      page.on('pageerror', (e) => errors.push(e.message))
      await page.setViewportSize({ width: 320, height: 640 })
      await page.goto(`/studio/${s.slug}?state=${state}`)
      await expect(page.getByRole('main')).toBeVisible()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow).toBeLessThanOrEqual(0)
      expect(errors).toEqual([])
    })
  }
}

test('the video mock shows the progress privacy notice and the activity line', async ({ page }) => {
  await page.goto('/studio/video?state=ready')
  await expect(page.getByText(messages('en').privacy.body)).toBeVisible()
  await expect(page.getByText('Activity 2 of 4')).toBeVisible()
})

test('the quiz mock shows the progress privacy notice', async ({ page }) => {
  await page.goto('/studio/quiz?state=question')
  await expect(page.getByText(messages('en').privacy.body)).toBeVisible()
})

test('the set-password mock shows a message for the failing field', async ({ page }) => {
  await page.goto('/studio/set-password?state=name-error')
  await expect(page.getByRole('alert').filter({ hasText: messages('en').setPassword.errorDisplayName })).toBeVisible()
  await page.goto('/studio/set-password?state=password-error')
  await expect(page.getByRole('alert').filter({ hasText: messages('en').setPassword.error.replace('{min}', '8') })).toBeVisible()
})

test('the sign-in mock shows the service-unavailable notice above the form', async ({ page }) => {
  await page.goto('/studio/sign-in?state=unavailable')
  await expect(page.getByRole('alert').filter({ hasText: messages('en').unavailable.title })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: messages('en').signIn.title })).toBeVisible()
})

test('the profile mock shows the names, the language link and sign out', async ({ page }) => {
  await page.goto('/studio/profile?state=saved')
  const p = messages('en').profile
  await expect(page.getByLabel(p.displayName)).toBeVisible()
  await expect(page.getByLabel(p.nickname)).toBeVisible()
  await expect(page.getByRole('link', { name: p.language })).toHaveAttribute('href', '/studio/language')
  await expect(page.getByRole('button', { name: p.signOut })).toBeVisible()
  await expect(page.getByText(p.saved)).toBeVisible()
})

test('the privacy notice follows the interface language', async ({ browser }) => {
  const ctx = await browser.newContext({ locale: 'vi', extraHTTPHeaders: { 'Accept-Language': 'vi' }, baseURL: 'http://localhost:3101' })
  const page = await ctx.newPage()
  await page.goto('/studio/video?state=ready')
  await expect(page.getByText(messages('vi').privacy.body)).toBeVisible()
  await ctx.close()
})

test('the quiz selection can change before Check', async ({ page }) => {
  await page.goto('/studio/quiz?state=question')
  const check = page.getByRole('button', { name: messages('en').quiz.check })
  await expect(check).toBeDisabled()
  await page.getByRole('button', { name: /^A/ }).click()
  await expect(check).toBeEnabled()
  await page.getByRole('button', { name: /^B/ }).click()
  await expect(page.getByRole('button', { name: /^B/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: /^A/ })).toHaveAttribute('aria-pressed', 'false')
})

test('touch targets are at least 44 CSS px', async ({ page }) => {
  for (const url of ['/studio/quiz?state=wrong', '/studio/lessons?state=courses', '/studio/sign-in?state=form']) {
    await page.goto(url)
    const small = await page.evaluate(() =>
      [...document.querySelectorAll('main a, main button, main input')]
        .map((el) => ({ el: el.textContent?.trim() || el.getAttribute('name'), h: el.getBoundingClientRect().height }))
        .filter((x) => x.h > 0 && x.h < 43.5),
    )
    expect(small, url).toEqual([])
  }
})
