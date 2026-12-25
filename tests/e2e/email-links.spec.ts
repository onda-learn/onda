import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed } from '@/supabase/seed'
import { service, update } from '@/tests/support/onda-db'
import { createClient } from '@supabase/supabase-js'
import { localStack } from '@/tests/support/stack'

type Messages = Record<string, Record<string, string>>
const en = JSON.parse(readFileSync('messages/en.json', 'utf8')) as Messages
const mail = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324'

test.use({ locale: 'en', extraHTTPHeaders: { 'Accept-Language': 'en' } })
test.beforeAll(async () => {
  await seed()
})

// The link the local mail catcher holds for this address. The host is the stack's site URL, so only the path is kept.
async function linkFor(email: string) {
  for (let i = 0; i < 30; i++) {
    const found = (await (await fetch(`${mail}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json()) as {
      messages: { ID: string }[]
    }
    const id = found.messages[0]?.ID
    if (id) {
      const body = (await (await fetch(`${mail}/api/v1/message/${id}`)).json()) as { HTML: string }
      const href = /href="([^"]*\/auth\/confirm\?[^"]*)"/.exec(body.HTML)?.[1]
      if (!href) throw new Error('no link in the email')
      const url = new URL(href.replaceAll('&amp;', '&'))
      return url.pathname + url.search
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error(`no email for ${email}`)
}

const heading = (page: Page, text: string) => expect(page.getByRole('heading', { level: 1, name: text })).toBeVisible()
const password = 'a-new-password-1'

test('an invited member opens the link, sets a name and a password, and reaches the lessons', async ({ page }) => {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const invited = await service.auth.admin.inviteUserByEmail(email)
  if (invited.error) throw new Error(invited.error.message)

  await page.goto(await linkFor(email))
  await expect(page).toHaveURL(/\/set-password/)
  await heading(page, en.setPassword!.title!)
  await page.getByLabel(en.setPassword!.displayName!).fill('Minh')
  await page.getByLabel(en.setPassword!.password!, { exact: true }).fill(password)
  await page.getByLabel(en.setPassword!.confirmPassword!).fill(password)
  await page.getByRole('button', { name: en.setPassword!.submit! }).click()
  await expect(page).toHaveURL(/\/$/)
  await heading(page, 'Minh')
})

test('an existing member opens a recovery link, sets a password and reaches the lessons', async ({ page }) => {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const created = await service.auth.admin.createUser({
    email,
    password: `pw-${crypto.randomUUID()}`,
    email_confirm: true,
  })
  if (created.error) throw new Error(created.error.message)
  await update('members', { id: created.data.user.id }, { display_name: 'Lan' })
  const stack = localStack()
  const anon = createClient(stack.url, stack.publishableKey, { auth: { persistSession: false } })
  const sent = await anon.auth.resetPasswordForEmail(email)
  if (sent.error) throw new Error(sent.error.message)

  await page.goto(await linkFor(email))
  await expect(page).toHaveURL(/\/set-password/)
  await heading(page, en.setPassword!.title!)
  await expect(page.getByLabel(en.setPassword!.displayName!)).toHaveCount(0)
  await page.getByLabel(en.setPassword!.password!, { exact: true }).fill(password)
  await page.getByLabel(en.setPassword!.confirmPassword!).fill(password)
  await page.getByRole('button', { name: en.setPassword!.submit! }).click()
  await expect(page).toHaveURL(/\/$/)
  await heading(page, 'Lan')
})

test('a link that does not work asks for a fresh email and starts no session', async ({ page }) => {
  await page.goto('/auth/confirm?token_hash=not-a-token&type=invite')
  await heading(page, en.setPassword!.expiredTitle!)
  await expect(page.getByRole('alert').filter({ hasText: en.setPassword!.expiredBody! })).toBeVisible()
  await page.goto('/lessons')
  await expect(page).toHaveURL(/\/sign-in$/)
})
