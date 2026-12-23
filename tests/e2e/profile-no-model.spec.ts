import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed } from '@/supabase/seed'
import { insert, service, update } from '@/tests/support/onda-db'
import { signInAs } from '@/tests/support/sign-in'

const mayMemoryTitle = (JSON.parse(readFileSync('messages/en.json', 'utf8')) as { mayMemory: { title: string } })
  .mayMemory.title

// With no model configured (this project's app copy has none), the profile has no section on what Mây remembers (E10-REQ-33).
test.use({ locale: 'en', extraHTTPHeaders: { 'Accept-Language': 'en' } })
test.beforeAll(async () => {
  await seed()
})

test('the profile shows no section on what Mây remembers, even for a learner with a memory', async ({ page }) => {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  await update('members', { id: created.data.user.id }, { display_name: 'Lan' })
  await insert('companion_memories', { member_id: created.data.user.id, body: 'Likes short lessons.' })
  await signInAs(page, { email, password })
  await page.goto('/profile')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('region', { name: mayMemoryTitle })).toHaveCount(0)
  await expect(page.getByText('Likes short lessons.')).toHaveCount(0)
})
