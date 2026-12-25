import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import postgres from 'postgres'
import { service } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

type Messages = Record<string, Record<string, string>>
const load = (name: string) => JSON.parse(readFileSync(`messages/${name}.json`, 'utf8')) as Messages
const en = load('en')
const vi = load('vi')
const mail = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324'

// The list is shared by the whole stack, so this file only adds and removes a domain of its own.
const domain = `signup-${crypto.randomUUID()}.test`
const password = 'a-new-password-1'

test.use({ locale: 'en', extraHTTPHeaders: { 'Accept-Language': 'en' } })

// Only the operator writes the domain list, so the test writes it as `postgres`.
const sql = postgres(localStack().dbUrl, { max: 1 })
test.beforeAll(async () => {
  await sql`insert into public.signup_domains (domain) values (${domain})`
})
test.afterAll(async () => {
  await sql`delete from public.signup_domains where domain = ${domain}`
  // These rows count toward the hourly sign-up limit of the whole stack.
  await sql`delete from public.signup_requests where email like ${`%@${domain}`}`
  await sql.end()
  for (let page = 1; ; page++) {
    const { data, error } = await service.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw new Error(`listUsers: ${error.message}`)
    for (const user of data.users.filter((u) => u.email?.endsWith(`@${domain}`))) {
      // The members row has no cascade, so it goes first.
      const row = await service.from('members').delete().eq('id', user.id)
      if (row.error) throw new Error(`delete member: ${row.error.message}`)
      const gone = await service.auth.admin.deleteUser(user.id)
      if (gone.error) throw new Error(`deleteUser: ${gone.error.message}`)
    }
    if (data.users.length < 1000) break
  }
})

const emailsTo = async (email: string) =>
  (
    (await (await fetch(`${mail}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json()) as {
      messages: { ID: string; Subject: string }[]
    }
  ).messages

// The sign-up email, and the path of its link: the host is the stack's site URL, not the app under test.
async function signUpEmail(email: string) {
  await expect.poll(async () => (await emailsTo(email)).length).toBeGreaterThan(0)
  const [message] = await emailsTo(email)
  const body = (await (await fetch(`${mail}/api/v1/message/${message!.ID}`)).json()) as { HTML: string }
  const href = /href="([^"]*\/auth\/confirm\?[^"]*)"/.exec(body.HTML)?.[1]
  if (!href) throw new Error('no link in the email')
  const url = new URL(href.replaceAll('&amp;', '&'))
  return { subject: message!.Subject, html: body.HTML, path: url.pathname + url.search }
}

const heading = (page: Page, text: string) => expect(page.getByRole('heading', { level: 1, name: text })).toBeVisible()

async function submitEmail(page: Page, m: Messages, email: string) {
  await page.getByLabel(m.signUp!.email!).fill(email)
  await page.getByRole('button', { name: m.signUp!.submit!, exact: true }).click()
}

// From the emailed link to the home page.
async function finishSetup(page: Page, m: Messages, path: string) {
  await page.goto(path)
  await expect(page).toHaveURL(/\/set-password/)
  await heading(page, m.setPassword!.title!)
  await page.getByLabel(m.setPassword!.displayName!).fill('Minh')
  await page.getByLabel(m.setPassword!.password!, { exact: true }).fill(password)
  await page.getByLabel(m.setPassword!.confirmPassword!).fill(password)
  await page.getByRole('button', { name: m.setPassword!.submit! }).click()
  await expect(page).toHaveURL(/\/$/)
  await heading(page, 'Minh')
}

test('a person with a listed address signs up, follows the email and reaches the home page', async ({ page }) => {
  const email = `e2e-${crypto.randomUUID()}@${domain}`
  await page.goto('/sign-in')
  await page.getByRole('link', { name: en.signUp!.link! }).click()
  await heading(page, en.signUp!.title!)
  await submitEmail(page, en, email)
  await heading(page, en.signUp!.sentTitle!)

  const sent = await signUpEmail(email)
  expect(sent.subject).toContain('Confirm your Onda email')
  expect(sent.html).toContain('Confirm your email')
  await finishSetup(page, en, sent.path)
})

test('an unlisted address reads the refusal and gets no email', async ({ page }) => {
  const email = `e2e-${crypto.randomUUID()}@unlisted-${domain}`
  await page.goto('/sign-up')
  await submitEmail(page, en, email)
  await expect(page.getByRole('alert').filter({ hasText: en.signUp!.refused! })).toBeVisible()
  await expect(page).toHaveURL(/\/sign-up$/)
  expect(await emailsTo(email)).toHaveLength(0)
})

test('a visitor picks Vietnamese before sign-in and keeps it through sign-up', async ({ page }) => {
  const email = `e2e-${crypto.randomUUID()}@${domain}`
  const html = page.locator('html')
  await page.goto('/sign-in')
  await expect(html).toHaveAttribute('lang', 'en')
  await page.getByRole('button', { name: vi.language!.vi! }).click()
  await expect(html).toHaveAttribute('lang', 'vi')
  await page.reload()
  await heading(page, vi.signIn!.title!)

  await page.getByRole('link', { name: vi.signUp!.link! }).click()
  await heading(page, vi.signUp!.title!)
  await page.reload()
  await heading(page, vi.signUp!.title!)
  await submitEmail(page, vi, email)
  await heading(page, vi.signUp!.sentTitle!)

  await finishSetup(page, vi, (await signUpEmail(email)).path)
  await expect(html).toHaveAttribute('lang', 'vi')
})
