import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed } from '@/supabase/seed'
import { lessonTree, service, stored, update } from '@/tests/support/onda-db'
import { signInAs } from '@/tests/support/sign-in'

// A member shares a lesson by link, another member opens it, the author copies and removes it (E11-REQ-40..47).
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

async function newMember(name: string) {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  await update('members', { id: created.data.user.id }, { display_name: name, avatar: 'turtle' })
  return { id: created.data.user.id, email, password }
}

test('an author shares a draft, a member opens the link, the author copies it and removes it', async ({
  page,
  browser,
}) => {
  const author = await newMember('Lan')
  const learner = await newMember('Minh')
  const tag = crypto.randomUUID().slice(0, 8)
  const tree = await lessonTree({ authorId: author.id })
  await update('lessons', { id: tree.lessonId }, { title: `Share ${tag}` })

  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await signInAs(page, author)
  await page.goto('/profile')
  const section = page.getByRole('region', { name: m('myLessons.title') })
  const rowOf = (state: string) =>
    section
      .getByRole('listitem')
      .filter({ hasText: `Share ${tag}` })
      .filter({ hasText: m(state) })
  const row = rowOf('myLessons.draft')

  // One confirmation, then the lesson waits for review and holds its link.
  await row.getByRole('button', { name: m('myLessons.share'), exact: true }).click()
  await page
    .getByRole('dialog', { name: m('myLessons.shareTitle') })
    .getByRole('button', { name: m('myLessons.share'), exact: true })
    .click()
  const waiting = rowOf('myLessons.waiting')
  await expect(waiting).toHaveCount(1)
  expect(await stored('lessons', { id: tree.lessonId })).toMatchObject({ status: 'shared' })
  await waiting.getByRole('button', { name: m('myLessons.copyLink') }).click()
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toMatch(new RegExp(`/lessons/${tree.lessonId}$`))

  // Another member learns from the link, with the mark and the author.
  const context = await browser.newContext({ locale: 'en', extraHTTPHeaders: { 'Accept-Language': 'en' } })
  const other = await context.newPage()
  await signInAs(other, learner)
  await other.goto(`/lessons/${tree.lessonId}/1`)
  await expect(other.getByText(m('lesson.notReviewed'))).toBeVisible()
  await expect(other.locator('[data-avatar="turtle"]').first()).toBeVisible()
  await expect(other.getByText('Lan')).toBeVisible()

  // The author copies it into a new draft, then removes the shared lesson after one confirmation.
  await waiting.getByRole('button', { name: m('myLessons.copyDraft') }).click()
  await expect(rowOf('myLessons.draft')).toHaveCount(1)
  await expect(section.getByText(m('myLessons.copiedNotice'))).toBeVisible()
  await waiting.getByRole('button', { name: m('myLessons.remove'), exact: true }).click()
  await page
    .getByRole('dialog', { name: m('myLessons.removeTitle') })
    .getByRole('button', { name: m('myLessons.remove'), exact: true })
    .click()
  await expect.poll(async () => (await stored('lessons', { id: tree.lessonId }))?.is_deleted).toBe(true)
  await other.goto(`/lessons/${tree.lessonId}/1`)
  await expect(other.getByText(m('accessLost.title'))).toBeVisible()
  await context.close()
})
