import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed } from '@/supabase/seed'
import { service, stored, update } from '@/tests/support/onda-db'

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

// A fresh member per test.
async function newMember() {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  await update('members', { id: created.data.user.id }, { display_name: 'lan' })
  return { id: created.data.user.id, email, password }
}

async function signIn(page: Page, who: { email: string; password: string }) {
  await page.goto('/sign-in')
  await page.getByLabel(m('signIn.email')).fill(who.email)
  await page.getByLabel(m('signIn.password')).fill(who.password)
  await page.getByRole('button', { name: m('signIn.submit') }).click()
  await expect(page).toHaveURL(/\/$/)
}

const radio = (page: Page, key: string) => page.getByRole('radio', { name: m(key) })

test('a new member sees the placeholder with their initial and nothing selected (E08-REQ-24.3)', async ({ page }) => {
  const who = await newMember()
  await signIn(page, who)
  // Home shows the placeholder once, in the greeting.
  await expect(page.locator('main [data-avatar="none"]')).toHaveCount(1)
  await expect(page.locator('main [data-avatar="none"]').first()).toHaveText('L')
  await page.goto('/profile')
  await expect(page.locator('main [data-avatar="none"]').first()).toHaveText('L')
  await expect(page.getByRole('radio')).toHaveCount(8)
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
  expect((await stored('members', { id: who.id }))?.avatar).toBeNull()
})

test('the turtle is saved, selected after a reload and shown on the profile, lessons and My Ocean (E08-REQ-24.2, 24.4)', async ({ page }) => {
  const who = await newMember()
  await signIn(page, who)
  await page.goto('/profile')
  await radio(page, 'avatars.turtle').check()
  await expect(page.getByText(m('profile.saved'))).toBeVisible()
  expect((await stored('members', { id: who.id }))?.avatar).toBe('turtle')

  await page.reload()
  await expect(radio(page, 'avatars.turtle')).toBeChecked()
  await expect(page.locator('main img[data-avatar="turtle"]').first()).toHaveAttribute('src', /\/avatars\/turtle\.svg$/)

  await page.goto('/')
  await expect(page.locator('main img[data-avatar="turtle"]')).toBeVisible()
  await page.goto('/ocean')
  await expect(page.locator('main img[data-avatar="turtle"]')).toBeVisible()

  // A member can change it at any time.
  await page.goto('/profile')
  await radio(page, 'avatars.otter').check()
  await expect(page.getByText(m('profile.saved'))).toBeVisible()
  expect((await stored('members', { id: who.id }))?.avatar).toBe('otter')
})

test('the picker works by keyboard: arrows move the selection, each option names its animal, targets are 44px (E08-REQ-24.6)', async ({ page }) => {
  const who = await newMember()
  await signIn(page, who)
  await page.goto('/profile')
  const group = page.getByRole('radiogroup', { name: m('profile.avatar') })
  await expect(group.getByRole('radio')).toHaveCount(8)
  for (const key of ['octopus', 'turtle', 'seal', 'puffer', 'shark', 'jelly', 'penguin', 'otter']) {
    await expect(radio(page, `avatars.${key}`)).toBeVisible()
    const box = (await radio(page, `avatars.${key}`).boundingBox())!
    expect(box.width).toBeGreaterThanOrEqual(44)
    expect(box.height).toBeGreaterThanOrEqual(44)
  }

  await radio(page, 'avatars.octopus').focus()
  await page.keyboard.press('ArrowRight')
  await expect(radio(page, 'avatars.turtle')).toBeChecked()
  await expect(radio(page, 'avatars.turtle')).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(radio(page, 'avatars.seal')).toBeChecked()
  await page.keyboard.press('ArrowLeft')
  await expect(radio(page, 'avatars.turtle')).toBeChecked()
  await expect(radio(page, 'avatars.seal')).not.toBeChecked()
  // The selection is not color alone: a check mark appears on the chosen portrait only.
  await expect(group.getByText('✓')).toHaveCount(1)
  await expect(page.getByText(m('profile.saved'))).toBeVisible()
  await expect.poll(async () => (await stored('members', { id: who.id }))?.avatar).toBe('turtle')
})

test('choosing an avatar and saving moves no control (E08-REQ-24)', async ({ page }) => {
  const who = await newMember()
  await signIn(page, who)
  await page.goto('/profile')
  const tops = () => page.locator('main').evaluate((main) => [...main.querySelectorAll('input, button, a, label')].map((e) => Math.round(e.getBoundingClientRect().top + window.scrollY)))
  const before = await tops()
  await radio(page, 'avatars.turtle').check()
  await expect(page.getByText(m('profile.saved'))).toBeVisible()
  expect(await tops()).toEqual(before)
})
