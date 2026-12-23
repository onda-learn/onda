import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed } from '@/supabase/seed'
import { insert, service, stored, update } from '@/tests/support/onda-db'
import { signInAs } from '@/tests/support/sign-in'

// The profile section where a member finds the lessons they wrote, and deletes a draft (E11-REQ-13, E11-REQ-14).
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

async function newMember() {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  await update('members', { id: created.data.user.id }, { display_name: 'Lan' })
  return { id: created.data.user.id, email, password }
}

const lesson = async (authorId: string, extra: Record<string, unknown> = {}) =>
  (await insert('lessons', { content_language: 'en', created_by: authorId, ...extra })).id as string

test('a member lists their lessons newest first and deletes a draft after one confirmation (E11-REQ-13, E11-REQ-14)', async ({
  page,
  browser,
}) => {
  const who = await newMember()
  const tag = crypto.randomUUID().slice(0, 8)
  const older = `Older ${tag}`
  const newer = `Newer ${tag}`
  await lesson(who.id, { title: older })
  const untitled = await lesson(who.id)
  const newest = await lesson(who.id, { title: newer })
  const stranger = await newMember()
  await lesson(stranger.id, { title: `Stranger ${tag}` })

  await signInAs(page, who)
  await page.goto('/profile')
  const section = page.getByRole('region', { name: m('myLessons.title') })
  const rows = section.getByRole('listitem')
  await expect(rows).toHaveCount(3)
  await expect(rows.nth(0)).toContainText(newer)
  await expect(rows.nth(1)).toContainText(m('myLessons.untitled'))
  await expect(rows.nth(2)).toContainText(older)
  await expect(rows.nth(0)).toContainText(m('myLessons.draft'))
  await expect(section.getByText(`Stranger ${tag}`)).toHaveCount(0)

  // Cancel changes nothing.
  const deleteOf = (row: ReturnType<typeof rows.nth>) =>
    row.getByRole('button', { name: m('myLessons.delete'), exact: true })
  await deleteOf(rows.nth(0)).click()
  const dialog = page.getByRole('dialog', { name: m('myLessons.confirmTitle') })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: m('myLessons.cancel') }).click()
  await expect(dialog).toBeHidden()
  await expect(rows).toHaveCount(3)
  expect(await stored('lessons', { id: newest })).toMatchObject({ is_deleted: false })

  // Confirm removes it, and the row stays gone after a reload.
  await deleteOf(rows.nth(0)).click()
  await dialog.getByRole('button', { name: m('myLessons.delete'), exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(rows).toHaveCount(2)
  await expect(section.getByText(newer)).toHaveCount(0)
  await expect.poll(async () => (await stored('lessons', { id: newest }))?.is_deleted).toBe(true)
  await page.reload()
  await expect(rows).toHaveCount(2)
  await expect(rows.nth(0)).toContainText(m('myLessons.untitled'))
  expect(await stored('lessons', { id: untitled })).toMatchObject({ is_deleted: false })

  // Another member sees none of it.
  const context = await browser.newContext({ locale: 'en', extraHTTPHeaders: { 'Accept-Language': 'en' } })
  const other = await context.newPage()
  await signInAs(other, stranger)
  await other.goto('/profile')
  const theirs = other.getByRole('region', { name: m('myLessons.title') })
  await expect(theirs.getByRole('listitem')).toHaveCount(1)
  await expect(theirs.getByText(`Stranger ${tag}`)).toBeVisible()
  await expect(theirs.getByText(older)).toHaveCount(0)
  await context.close()
})

test('a member with no lesson reads the one line, and a shared lesson has no delete', async ({ page }) => {
  const who = await newMember()
  await signInAs(page, who)
  await page.goto('/profile')
  const section = page.getByRole('region', { name: m('myLessons.title') })
  await expect(section.getByText(m('myLessons.empty'))).toBeVisible()
  await expect(section.getByRole('button')).toHaveCount(0)

  const title = `Shared ${crypto.randomUUID().slice(0, 8)}`
  const id = await lesson(who.id, { title, goal: 'Goal' })
  await update('lessons', { id }, { status: 'shared', shared_at: new Date().toISOString() })
  await page.reload()
  await expect(section.getByRole('listitem')).toHaveCount(1)
  await expect(section.getByText(title)).toBeVisible()
  await expect(section.getByText(m('myLessons.waiting'), { exact: true })).toBeVisible()
  await expect(section.getByRole('button', { name: m('myLessons.delete'), exact: true })).toHaveCount(0)
})

// This project's app copy has no model configured (E11-REQ-28).
test('with no model configured, "Share what you know" shows on neither the home page nor My lessons (E11-REQ-28)', async ({
  page,
}) => {
  const who = await newMember()
  await lesson(who.id, { title: 'A draft' })
  await signInAs(page, who)
  await page.goto('/profile')
  await expect(page.getByRole('region', { name: m('myLessons.title') })).toBeVisible()
  await expect(page.getByRole('button', { name: m('draft.share') })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'A draft' })).toHaveCount(0)
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: m('draft.share') })).toHaveCount(0)
})
