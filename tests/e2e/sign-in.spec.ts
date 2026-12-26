import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed, seedAccounts } from '@/supabase/seed'
import { service, setMember } from '@/tests/support/onda-db'

type Messages = Record<string, Record<string, string>>
const load = (name: string) => JSON.parse(readFileSync(`messages/${name}.json`, 'utf8')) as Messages
const en = load('en')
const vi = load('vi')

test.use({ locale: 'en', extraHTTPHeaders: { 'Accept-Language': 'en' } })
test.beforeAll(async () => {
  await seed()
})

async function newMember(state: Parameters<typeof setMember>[1] & { display_name?: string } = {}) {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  if (Object.keys(state).length > 0) await setMember(created.data.user.id, state)
  return { id: created.data.user.id, email, password }
}

async function signIn(page: Page, who: { email: string; password: string }, from = '/sign-in') {
  await page.goto(from)
  await page.getByLabel(en.signIn!.email!).fill(who.email)
  await page.getByLabel(en.signIn!.password!).fill(who.password)
  await page.getByRole('button', { name: en.signIn!.submit! }).click()
}

const heading = (page: Page, text: string) => expect(page.getByRole('heading', { level: 1, name: text })).toBeVisible()

test('a signed-out visitor is sent to sign-in', async ({ page }) => {
  await page.goto('/lessons')
  await expect(page).toHaveURL(/\/sign-in$/)
  await heading(page, en.signIn!.title!)
})

test('the seeded member signs in, reaches the home page and signs out', async ({ page }) => {
  await signIn(page, seedAccounts.member)
  await expect(page).toHaveURL(/\/$/)
  await heading(page, seedAccounts.member.displayName)

  await page.locator('[data-learner]').click()
  await page.getByRole('button', { name: en.profile!.signOut! }).click()
  await expect(page).toHaveURL(/\/sign-in$/)
  await heading(page, en.signIn!.title!)
  await page.goto('/lessons')
  await expect(page).toHaveURL(/\/sign-in$/)
})

test('a signed-out member who opens the pairing page returns to it', async ({ page }) => {
  await signIn(page, seedAccounts.member, '/pair')
  await expect(page).toHaveURL(/\/pair$/)
  await heading(page, en.pair!.title!)
})

test('a wrong password shows one message', async ({ page }) => {
  await signIn(page, { email: seedAccounts.member.email, password: 'wrong-password' })
  await expect(page.getByRole('alert').filter({ hasText: en.signIn!.error! })).toBeVisible()
  await expect(page).toHaveURL(/\/sign-in$/)
})

test('a first-run member sets a display name and a password before any lesson', async ({ page }) => {
  const who = await newMember()
  await signIn(page, who)
  await expect(page).toHaveURL(/\/set-password$/)
  await heading(page, en.setPassword!.title!)
  await expect(page.getByLabel(en.setPassword!.displayName!)).toBeFocused()
  await page.goto('/lessons')
  await expect(page).toHaveURL(/\/set-password$/)

  await page.getByLabel(en.setPassword!.displayName!).fill('x'.repeat(81))
  await page.getByLabel(en.setPassword!.password!, { exact: true }).fill('a-new-password-1')
  await page.getByLabel(en.setPassword!.confirmPassword!).fill('a-new-password-1')
  await page.getByRole('button', { name: en.setPassword!.submit! }).click()
  await expect(page.getByRole('alert').filter({ hasText: en.setPassword!.errorDisplayName! })).toBeVisible()
  await expect(page.getByLabel(en.setPassword!.displayName!)).toHaveValue('x'.repeat(81))

  await page.getByLabel(en.setPassword!.displayName!).fill('Minh')
  await page.getByLabel(en.setPassword!.password!, { exact: true }).fill('short')
  await page.getByLabel(en.setPassword!.confirmPassword!).fill('short')
  await page.getByRole('button', { name: en.setPassword!.submit! }).click()
  await expect(page.getByRole('alert').filter({ hasText: en.setPassword!.error!.replace('{min}', '8') })).toBeVisible()

  await expect(page.getByRole('alert').filter({ hasText: en.setPassword!.error!.replace('{min}', '8') })).toContainText(
    'at least 8 characters',
  )

  await page.getByLabel(en.setPassword!.password!, { exact: true }).fill('a-new-password-1')
  await page.getByLabel(en.setPassword!.confirmPassword!).fill('a-new-password-1')
  await page.getByLabel(en.profile!.nickname!).fill('Min')
  await page.getByRole('radio', { name: en.avatars!.otter! }).check()
  await page.getByRole('button', { name: en.setPassword!.submit! }).click()
  await expect(page).toHaveURL(/\/$/)
  await heading(page, 'Minh')
  await page.goto('/profile')
  await expect(page.getByLabel(en.profile!.nickname!)).toHaveValue('Min')
  await expect(page.getByRole('radio', { name: en.avatars!.otter! })).toBeChecked()
  await page.goto('/')
  // E06-REQ-10.2: the end of first run lands on the home page.
  await expect(page.getByRole('link', { name: en.home!.keepLearning!, exact: true })).toBeVisible()
})

test('first-run errors sit beside their field and name it for assistive technology', async ({ page }) => {
  const who = await newMember()
  await signIn(page, who)
  await expect(page).toHaveURL(/\/set-password$/)
  const name = page.getByLabel(en.setPassword!.displayName!)
  const password = page.getByLabel(en.setPassword!.password!, { exact: true })
  const confirm = page.getByLabel(en.setPassword!.confirmPassword!)
  const submit = page.getByRole('button', { name: en.setPassword!.submit! })

  await name.fill('x'.repeat(81))
  await password.fill('a-new-password-1')
  await confirm.fill('a-new-password-1')
  await submit.click()
  await expect(name).toHaveAttribute('aria-invalid', 'true')
  await expect(name).toHaveAccessibleDescription(en.setPassword!.errorDisplayName!)
  await expect(password).not.toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByRole('main').getByRole('alert')).toHaveCount(1)
  await expect(page.locator('div:has(> #displayName)').getByRole('alert')).toBeVisible()

  await name.fill('Minh')
  await password.fill('short')
  await confirm.fill('short')
  await submit.click()
  await expect(password).toHaveAttribute('aria-invalid', 'true')
  await expect(password).toHaveAccessibleDescription(
    new RegExp(`at least 8 characters.*${en.setPassword!.passwordHint!}`),
  )
  await expect(name).not.toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByRole('main').getByRole('alert')).toHaveCount(1)
  await expect(page.locator('div:has(> #password)').getByRole('alert')).toBeVisible()
})

test('the language choice persists after a reload', async ({ page }) => {
  const who = await newMember({ display_name: 'Lan' })
  await signIn(page, who)
  await expect(page).toHaveURL(/\/$/)
  await page.goto('/language')
  await heading(page, en.language!.title!)
  await page.getByRole('button', { name: vi.language!.vi! }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi')
  await heading(page, vi.language!.title!)
})

test('a suspended member is refused at sign-in', async ({ page }) => {
  const who = await newMember({ status: 'suspended' })
  await signIn(page, who)
  await expect(page).toHaveURL(/\/access-lost$/)
  await heading(page, en.accountLost!.title!)
  await page.goto('/lessons')
  await expect(page).toHaveURL(/\/sign-in$/)
})

test('a member suspended during a session sees the access-lost view on the next request', async ({ page }) => {
  const who = await newMember({ display_name: 'Lan' })
  await signIn(page, who)
  await expect(page).toHaveURL(/\/$/)
  await setMember(who.id, { status: 'suspended' })
  await page.reload()
  await expect(page).toHaveURL(/\/access-lost$/)
  await heading(page, en.accountLost!.title!)
})

test('the header shows the Onda wordmark', async ({ page }) => {
  await page.goto('/sign-in')
  const mark = page.getByRole('img', { name: 'Onda', exact: true })
  await expect(mark).toBeVisible()
  expect((await mark.boundingBox())!.width).toBeGreaterThanOrEqual(72)
})

test('the sign-in screen shows May', async ({ page }) => {
  await page.goto('/sign-in')
  const may = page.locator('main img[src*="may.svg"]')
  await expect(may).toBeVisible()
  await expect(may).toHaveAttribute('alt', '')
})
