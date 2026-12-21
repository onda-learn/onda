import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed } from '@/supabase/seed'
import { insert, lessonTree, service, update } from '@/tests/support/onda-db'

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

const COURSE = 'Asking better questions'
const FIRST = 'Open and closed questions'
const SECOND = 'Ask follow-up questions'

// A fresh member per test: learning records are never deleted.
async function newMember() {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  await update('members', { id: created.data.user.id }, { display_name: 'Lan' })
  return { id: created.data.user.id, email, password }
}

async function signIn(page: Page, who: { email: string; password: string }) {
  await page.goto('/sign-in')
  await page.getByLabel(m('signIn.email')).fill(who.email)
  await page.getByLabel(m('signIn.password')).fill(who.password)
  await page.getByRole('button', { name: m('signIn.submit') }).click()
  await expect(page).toHaveURL(/\/$/)
}

const courseId = async () => (await service.from('courses').select('id').eq('title', COURSE).single()).data!.id as string
const player = async (page: Page, event: 'ready' | 'ended') => {
  await page.waitForFunction(() => Reflect.get(window, '__ondaPlayer') !== undefined)
  await page.evaluate((e) => Reflect.get(window, '__ondaPlayer')[e](), event)
}
const choice = (page: Page, text: string) => page.getByRole('button', { name: new RegExp(text) })
const check = (page: Page) => page.getByRole('button', { name: m('quiz.check'), exact: true })
// Inside the map list only: the pinned action names its lesson too.
const stop = (page: Page, title: string) => page.getByRole('list', { name: m('courseMap.mapLabel') }).getByRole('link', { name: new RegExp(title) })
// The pinned action names the current lesson by its position.
const proceed = (page: Page, n: number) => page.getByRole('link', { name: m('courseMap.continue').replace('{n}', String(n)) })
const proceedAny = (page: Page) => page.getByRole('link', { name: m('courseMap.continue').split(' ')[0]! })
// The numbers in the header chips, as on the home page: the stars, and whether the streak shows.
const counters = async (page: Page) => ({
  stars: (await page.locator('[data-chip="stars"] [aria-hidden]').first().textContent())!.trim(),
  streak: await page.locator('[data-chip="streak"]').count(),
})

// Finishes the four activities of the first sample lesson from its resume point.
async function finishFirstLesson(page: Page) {
  await player(page, 'ended')
  await choice(page, 'What went well in the release').click()
  await check(page).click()
  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await choice(page, 'Move on to the next topic').click()
  await check(page).click()
  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await player(page, 'ended')
  await choice(page, 'What got in the way of the deadline').click()
  await check(page).click()
  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await expect(page).toHaveURL(/\/summary$/)
}

test('list, map, continue, finish a lesson, return: the marker moves and the count grows (E05-REQ-01, 02.2, 03.1)', async ({ page }) => {
  await signIn(page, await newMember())
  await page.goto('/lessons')
  const section = page.getByRole('region', { name: COURSE })
  await expect(section.getByText(m('courseMap.progress').replace('{done}', '0').replace('{total}', '2'))).toBeVisible()
  await section.getByRole('link', { name: m('lessonList.openMap') }).click()
  await expect(page).toHaveURL(new RegExp(`/courses/${await courseId()}$`))

  await expect(page.getByRole('heading', { level: 1, name: COURSE })).toBeVisible()
  await expect(stop(page, FIRST)).toContainText(m('courseMap.stopCurrent'))
  await expect(stop(page, SECOND)).toContainText(m('courseMap.stopUpcoming'))
  await expect(proceed(page, 1)).toContainText(FIRST)
  await expect(proceed(page, 1)).toHaveAttribute('href', (await stop(page, FIRST).getAttribute('href'))!)
  await proceed(page, 1).click()
  await expect(page).toHaveURL(/\/lessons\/[0-9a-f-]{36}\/1$/)
  await finishFirstLesson(page)

  await page.getByRole('link', { name: m('summary.back') }).click()
  await expect(page).toHaveURL(/\/$/)
  await page.getByRole('navigation', { name: m('nav.label') }).getByRole('link', { name: m('nav.lessons') }).click()
  await expect(section.getByText(m('courseMap.progress').replace('{done}', '1').replace('{total}', '2'))).toBeVisible()
  await section.getByRole('link', { name: m('lessonList.openMap') }).click()
  await expect(stop(page, FIRST)).toContainText(m('courseMap.stopDone'))
  await expect(stop(page, SECOND)).toContainText(m('courseMap.stopCurrent'))
  await expect(proceed(page, 2)).toBeVisible()
})

test('the header counters show the same stars and streak as home, and the Onda mark leads home', async ({ page }) => {
  await signIn(page, await newMember())
  const home = await counters(page)
  await page.goto(`/courses/${await courseId()}`)
  expect(await counters(page)).toEqual(home)
  await page.getByRole('link', { name: m('shell.home') }).click()
  await expect(page).toHaveURL(/\/$/)
})

test('a phone 320 px wide has no horizontal scroll on the map', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await signIn(page, await newMember())
  await page.goto(`/courses/${await courseId()}`)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})

test('a member opens a later stop directly from the map (E05-REQ-03.2)', async ({ page }) => {
  await signIn(page, await newMember())
  await page.goto(`/courses/${await courseId()}`)
  await stop(page, SECOND).click()
  await expect(page).toHaveURL(/\/lessons\/[0-9a-f-]{36}\/1$/)
  await expect(page.getByRole('heading', { level: 1, name: SECOND })).toBeVisible()
})

test('keyboard order follows course order and each stop names its lesson and state (E05-REQ-05.1)', async ({ page }) => {
  await signIn(page, await newMember())
  await page.goto(`/courses/${await courseId()}`)
  const list = page.getByRole('list', { name: m('courseMap.mapLabel') })
  const names = await list.getByRole('link').evaluateAll((els) => els.map((e) => e.textContent ?? ''))
  expect(names).toHaveLength(2)
  expect(names[0]).toContain(FIRST)
  expect(names[0]).toContain(m('courseMap.stopCurrent'))
  expect(names[1]).toContain(SECOND)
  expect(names[1]).toContain(m('courseMap.stopUpcoming'))

  // The icon shows the state, and the same state is text for assistive technology.
  const first = list.getByRole('link').first()
  await expect(first.locator('.sr-only')).toContainText(`${m('courseMap.stopCurrent')}:`)
  await expect(first.locator('img[src^="/journey/"]')).toHaveCount(1)
  await expect(list.getByRole('link').nth(1).locator('.sr-only')).toContainText(`${m('courseMap.stopUpcoming')}:`)
  await expect(list.getByRole('link').nth(1).locator('svg')).toHaveCount(1)
  await first.focus()
  await page.keyboard.press('Tab')
  await expect(list.getByRole('link').nth(1)).toBeFocused()
  const headings = await list.getByRole('heading').allTextContents()
  expect(headings.map((h) => h.trim())).toEqual(['Open questions', 'Follow-up questions'])
})

test('a long map opens scrolled to the current stop, and the continue action stays on screen (E05-REQ-05.2)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  const who = await newMember()
  const admin = (await service.from('members').select('id').eq('is_admin', true).limit(1).single()).data!.id as string
  const id = (await insert('courses', { title: 'Long course', status: 'published' })).id as string
  const lectureId = (await insert('lectures', { course_id: id, title: 'Long lecture', position: 1 })).id as string
  const trees = []
  for (let i = 1; i <= 12; i++) {
    const t = await lessonTree({ publishedBy: admin })
    await update('lessons', { id: t.lessonId }, { title: `Long stop ${i}` })
    await insert('lecture_lessons', { lecture_id: lectureId, course_id: id, lesson_id: t.lessonId, position: i })
    trees.push(t)
  }
  for (const t of trees.slice(0, 9))
    for (const activityId of [t.videoId, t.quizId]) await insert('activity_progress', { member_id: who.id, activity_id: activityId, lesson_id: t.lessonId })

  await signIn(page, who)
  await page.goto(`/courses/${id}`)
  await expect(stop(page, 'Long stop 10')).toBeInViewport()
  await expect(stop(page, 'Long stop 1$')).not.toBeInViewport()
  await expect(proceed(page, 10)).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})

test('a finished course shows the completed state and no continue action (E05-REQ-02.4)', async ({ page }) => {
  const who = await newMember()
  const id = await courseId()
  const lessons = (await service.from('lecture_lessons').select('lesson_id').eq('course_id', id)).data!
  for (const { lesson_id } of lessons) {
    const activities = (await service.from('lesson_activities').select('id').eq('lesson_id', lesson_id)).data!
    for (const a of activities) await insert('activity_progress', { member_id: who.id, activity_id: a.id, lesson_id })
  }
  await signIn(page, who)
  await page.goto(`/courses/${id}`)
  await expect(page.getByText(m('courseMap.completeTitle'))).toBeVisible()
  await expect(proceedAny(page)).toHaveCount(0)
  await expect(stop(page, FIRST)).toContainText(m('courseMap.stopDone'))
  await expect(stop(page, SECOND)).toContainText(m('courseMap.stopDone'))
})

test('a draft course, a deleted course and an unknown id show the not-found state (E05-REQ-05.3)', async ({ page }) => {
  await signIn(page, await newMember())
  const draft = (await insert('courses', { title: 'Hidden draft course', status: 'draft' })).id as string
  const deleted = (await insert('courses', { title: 'Gone course', status: 'published' })).id as string
  await update('courses', { id: deleted }, { is_deleted: true })
  for (const id of [draft, deleted, crypto.randomUUID(), 'not-an-id']) {
    await page.goto(`/courses/${id}`)
    await expect(page.getByRole('heading', { level: 1, name: m('courseMap.notFoundTitle') })).toBeVisible()
    await expect(page.getByText('Hidden draft course')).toHaveCount(0)
  }
})
