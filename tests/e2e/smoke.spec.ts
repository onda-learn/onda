import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seedAccounts } from '@/supabase/seed'

// Runs against any deployment: `BASE_URL=<url> npm run test:smoke`. Needs no local stack.
const en = JSON.parse(readFileSync('messages/en.json', 'utf8')) as Record<string, Record<string, string>>
const email = process.env.ONDA_SMOKE_EMAIL ?? seedAccounts.member.email
const password = process.env.ONDA_SMOKE_PASSWORD ?? seedAccounts.member.password

test.use({ locale: 'en', extraHTTPHeaders: { 'Accept-Language': 'en' } })

test('smoke: a member signs in, reaches the home page and signs out', async ({ page }) => {
  await page.goto('/sign-in')
  await page.getByLabel(en.signIn!.email!).fill(email)
  await page.getByLabel(en.signIn!.password!).fill(password)
  await page.getByRole('button', { name: en.signIn!.submit! }).click()
  await expect(page).toHaveURL(/\/$/)
  const bar = page.getByRole('navigation', { name: en.nav!.label! })
  await expect(bar).toBeVisible()

  await page.getByRole('link', { name: en.home!.profileLink!, exact: true }).click()
  await page.getByRole('button', { name: en.profile!.signOut! }).click()
  await expect(page).toHaveURL(/\/sign-in$/)
})
