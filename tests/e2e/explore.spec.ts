import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed, seedAccounts } from '@/supabase/seed'
import { insert, service, update } from '@/tests/support/onda-db'
import { signInAs } from '@/tests/support/sign-in'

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

const OPEN = 'Asking better questions'
const INVITED = 'Team onboarding'
const RETIRED = 'Retired catalogue'

// A fresh member who is not added to any course.
async function newMember() {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  await update('members', { id: created.data.user.id }, { display_name: 'Lan' })
  return { id: created.data.user.id, email, password }
}

const courseId = async (title: string) =>
  (await service.from('courses').select('id').eq('title', title).single()).data!.id as string
const row = (page: Page) => page.getByRole('list', { name: m('home.courses') })

test.describe('Explore (E13-REQ-30, 31)', () => {
  test('Lan finds her invited course and the open ones, not the unpublished one; search, cover, map link and the bar', async ({
    page,
  }) => {
    await signInAs(page, seedAccounts.member)
    await page
      .getByRole('navigation', { name: m('nav.label') })
      .getByRole('link', { name: m('nav.explore'), exact: true })
      .click()
    await expect(page).toHaveURL(/\/explore$/)
    await expect(
      page.getByRole('navigation', { name: m('nav.label') }).getByRole('link', { name: m('nav.explore'), exact: true }),
    ).toHaveAttribute('aria-current', 'page')
    await expect(page.getByRole('heading', { level: 1, name: m('explore.title') })).toBeVisible()
    await expect(page.getByRole('link', { name: new RegExp(INVITED) })).toBeVisible()
    await expect(page.getByRole('link', { name: new RegExp(OPEN) })).toBeVisible()
    await expect(page.getByText(RETIRED)).toHaveCount(0)

    // The cover of the course that has one is an image that loads.
    const cover = page.getByRole('link', { name: new RegExp(OPEN) }).locator('img')
    await expect(cover).toBeVisible()
    await expect(cover).not.toHaveAttribute('src', /\/journey\//)
    await expect.poll(() => cover.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)

    const search = page.getByRole('searchbox', { name: m('explore.search') })
    await search.fill('team')
    await expect(page.getByRole('link', { name: new RegExp(INVITED) })).toBeVisible()
    await expect(page.getByRole('link', { name: new RegExp(OPEN) })).toHaveCount(0)
    await search.fill('zzzz')
    await expect(page.getByText(m('explore.noMatch'))).toBeVisible()

    await search.fill('')
    await page.getByRole('link', { name: new RegExp(OPEN) }).click()
    await expect(page).toHaveURL(new RegExp(`/courses/${await courseId(OPEN)}$`))
  })

  test('a member who was not added does not see the invited course', async ({ page }) => {
    await signInAs(page, await newMember())
    await page.goto('/explore')
    await expect(page.getByRole('link', { name: new RegExp(OPEN) })).toBeVisible()
    await expect(page.getByText(INVITED)).toHaveCount(0)
  })

  for (const width of [390, 761]) {
    test(`at ${width} px nothing scrolls sideways and text keeps the type scale`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await signInAs(page, seedAccounts.member)
      await page.goto('/explore')
      await expect(page.getByRole('heading', { level: 1, name: m('explore.title') })).toBeVisible()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
      ).toBeLessThanOrEqual(0)
      const sizes = await page.evaluate(() => [
        ...new Set(
          [...document.querySelectorAll('main *')]
            .filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim()))
            .map((e) => getComputedStyle(e).fontSize),
        ),
      ])
      for (const size of sizes) expect(['14px', '16px', '18px', '20px']).toContain(size)
    })
  }
})

test.describe('the home row of my courses (E13-REQ-32)', () => {
  test('shows the added course; a course with progress comes first; open courses without progress stay out', async ({
    page,
  }) => {
    const who = await newMember()
    await insert('course_members', { course_id: await courseId(INVITED), member_id: who.id })
    await signInAs(page, who)
    await expect(row(page).getByRole('listitem')).toHaveCount(1)
    await expect(row(page).getByRole('listitem').filter({ hasText: INVITED })).toBeVisible()
    await expect(row(page).getByText(OPEN)).toHaveCount(0)

    const lesson = (
      await service
        .from('lessons')
        .select('id, lesson_activities(id)')
        .eq('title', 'Open and closed questions')
        .single()
    ).data!
    expect(
      (
        await service
          .from('activity_progress')
          .insert({ member_id: who.id, activity_id: lesson.lesson_activities[0]!.id, lesson_id: lesson.id })
      ).error,
    ).toBeNull()
    await page.goto('/')
    const items = row(page).getByRole('listitem')
    await expect(items).toHaveCount(2)
    await expect(items.first()).toContainText(OPEN)
    await expect(items.nth(1)).toContainText(INVITED)
  })

  test('with no added course and no progress the row is absent', async ({ page }) => {
    await signInAs(page, await newMember())
    await expect(page.getByRole('heading', { level: 1, name: 'Lan' })).toBeVisible()
    await expect(row(page)).toHaveCount(0)
  })
})
