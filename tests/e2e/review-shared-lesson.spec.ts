import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { storeObject } from '@/server/privileged/storage'
import { seed } from '@/supabase/seed'
import { insert, lessonTree, newFlashcard, service, share, stored, update } from '@/tests/support/onda-db'
import { signInAs } from '@/tests/support/sign-in'
import { searchList } from '@/tests/support/search-list'

// An admin finds the lessons that wait, reads one with its answers, declines it and approves another (E11-REQ-50..54).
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

async function newMember(name: string, isAdmin = false) {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  await update('members', { id: created.data.user.id }, { display_name: name, is_admin: isAdmin })
  return { id: created.data.user.id, email, password }
}

test('an admin reads the waiting lessons oldest first, declines one with a note and approves another', async ({
  page,
  browser,
}) => {
  const [admin, author] = [await newMember('Ada', true), await newMember('Lan')]
  const tag = crypto.randomUUID().slice(0, 8)
  const [first, second] = [
    await lessonTree({ authorId: author.id, shared: true }),
    await lessonTree({ authorId: author.id, shared: true }),
  ]
  await update('lessons', { id: first.lessonId }, { title: `First ${tag}`, shared_at: '2020-01-01T00:00:00Z' })
  await newFlashcard(first.lessonId)
  await update('lessons', { id: second.lessonId }, { title: `Second ${tag}`, shared_at: '2020-01-02T00:00:00Z' })

  // A member who is not an admin sees no such section.
  const context = await browser.newContext({ locale: 'en', extraHTTPHeaders: { 'Accept-Language': 'en' } })
  const member = await context.newPage()
  await signInAs(member, author)
  await member.goto('/profile')
  await expect(member.getByRole('region', { name: m('myLessons.title') })).toBeVisible()
  await expect(member.getByRole('region', { name: m('lessonReview.listTitle') })).toHaveCount(0)

  await signInAs(page, admin)
  await page.goto('/profile')
  const list = page.getByRole('region', { name: m('lessonReview.listTitle') })
  const rows = list.getByRole('listitem').filter({ hasText: tag })
  await expect(rows).toHaveCount(2)
  await expect(rows.nth(0)).toContainText(`First ${tag}`)
  await expect(rows.nth(0)).toContainText('Lan')
  await expect(rows.nth(1)).toContainText(`Second ${tag}`)

  // The review screen marks the correct choice and shows the explanations.
  await rows.nth(0).getByRole('link').click()
  await expect(page.getByRole('heading', { level: 1, name: `First ${tag}` })).toBeVisible()
  await expect(page.locator('[data-correct="true"]')).toHaveCount(1)
  await expect(page.locator('[data-correct="false"]')).toHaveCount(1)
  await expect(page.getByText('Yes', { exact: true })).toBeVisible()
  // Approval publishes the flashcards too, so the admin reads them.
  await expect(page.getByText('Front 1', { exact: true })).toBeVisible()

  // A decline needs a note, and the lesson leaves the list.
  await page.getByRole('button', { name: m('lessonReview.decline'), exact: true }).click()
  await expect(page.getByRole('button', { name: m('lessonReview.decline'), exact: true })).toBeDisabled()
  await page.getByLabel(m('lessonReview.noteLabel')).fill('Add one more example.')
  await page.getByRole('button', { name: m('lessonReview.decline'), exact: true }).click()
  await expect(page).toHaveURL(/\/profile$/)
  await expect(list.getByRole('listitem').filter({ hasText: tag })).toHaveCount(1)
  expect(await stored('lessons', { id: first.lessonId })).toMatchObject({
    status: 'shared',
    decline_note: 'Add one more example.',
  })

  // The author reads the outcome.
  await member.reload()
  const mine = member
    .getByRole('region', { name: m('myLessons.title') })
    .getByRole('listitem')
    .filter({ hasText: `First ${tag}` })
  await expect(mine).toContainText('Add one more example.')

  // Approval publishes the other lesson.
  await list
    .getByRole('listitem')
    .filter({ hasText: `Second ${tag}` })
    .getByRole('link')
    .click()
  await page.getByRole('button', { name: m('lessonReview.approve'), exact: true }).click()
  await expect(page).toHaveURL(/\/profile$/)
  await expect(list.getByRole('listitem').filter({ hasText: tag })).toHaveCount(0)
  expect(await stored('lessons', { id: second.lessonId })).toMatchObject({
    status: 'published',
    published_by: admin.id,
  })
  await member.goto('/lessons')
  await searchList(member, 'lessonList', `Second ${tag}`)
  await expect(member.getByText(`Second ${tag}`)).toBeVisible()
  await context.close()

  // An admin whose right was revoked in the open screen is refused, and stays signed in.
  await page.goto(`/lessons/${second.lessonId}/review`)
  await page.getByRole('button', { name: m('lessonReview.remove'), exact: true }).click()
  await update('members', { id: admin.id }, { is_admin: false })
  await page
    .getByRole('dialog')
    .getByRole('button', { name: m('lessonReview.remove'), exact: true })
    .click()
  await expect(page.getByText(m('lessonReview.revoked'))).toBeVisible()
  await expect(page.getByRole('button', { name: m('lessonReview.remove'), exact: true })).toHaveCount(0)
  await page.goto('/profile')
  await expect(page.getByRole('region', { name: m('myLessons.title') })).toBeVisible()

  // An admin suspended in the open screen leaves it at once, and reads that their access has ended.
  await update('members', { id: admin.id }, { is_admin: true })
  await page.goto(`/lessons/${second.lessonId}/review`)
  await page.getByRole('button', { name: m('lessonReview.remove'), exact: true }).click()
  await update('members', { id: admin.id }, { status: 'suspended' })
  await page
    .getByRole('dialog')
    .getByRole('button', { name: m('lessonReview.remove'), exact: true })
    .click()
  await expect(page.getByRole('heading', { name: m('accountLost.title') })).toBeVisible()
})

test('an admin sees the image of a slide on the review screen (E11-REQ-51, 60)', async ({ page }) => {
  const [admin, author] = [await newMember('Ada', true), await newMember('Lan')]
  const t = await lessonTree({ authorId: author.id })
  const file = (
    await insert('files', {
      purpose: 'slide_image',
      filename: 'a.png',
      media_type: 'image/png',
      size_bytes: 1,
      status: 'verified',
      verified_at: new Date().toISOString(),
      created_by: author.id,
    })
  ).id as string
  const up = await storeObject(
    service,
    { id: file, purpose: 'slide_image' },
    readFileSync('supabase/seed-data/sample-slide.png'),
    'image/png',
  )
  expect(up.success).toBe(true)
  const slides = {
    slides: [
      { id: crypto.randomUUID(), layout: 'image', title: 'Look', image: { file_id: file, alt: 'A lighthouse' } },
    ],
  }
  await insert('lesson_activities', { lesson_id: t.lessonId, kind: 'slides', position: 3, content: slides })
  await share(t.lessonId)

  await signInAs(page, admin)
  await page.goto(`/lessons/${t.lessonId}/review`)
  const shown = page.getByRole('img', { name: 'A lighthouse' })
  await expect(shown).toBeVisible()
  expect(await shown.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
})
