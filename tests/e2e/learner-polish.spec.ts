import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed } from '@/supabase/seed'
import { draftLesson, insert, publish, service, videoContent } from '@/tests/support/onda-db'
import { quizUrl } from '@/tests/support/quiz-url'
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

async function signedIn(page: Page) {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  await service.from('members').update({ display_name: 'Lan' }).eq('id', created.data.user.id)
  await signInAs(page, { email, password })
}

const lessonId = async (title: string) =>
  (await service.from('lessons').select('id').eq('title', title).single()).data!.id as string
const choice = (page: Page, text: string) => page.getByRole('button', { name: new RegExp(text) })
const check = (page: Page) => page.getByRole('button', { name: m('quiz.check'), exact: true })

test('review lists lessons in the order of the lesson list', async ({ page }) => {
  await signedIn(page)
  // Answer the later lesson first, so that attempt time cannot explain the order.
  const sample = await lessonId('Open and closed questions')
  for (const [url, option] of [
    [`/lessons/${await lessonId('Ask follow-up questions')}/2`, 'Which step confused you most'],
    [await quizUrl(sample, 2, 'Which one is an open question?'), 'Did the release go well'],
  ] as const) {
    await page.goto(url)
    await choice(page, option).click()
    await check(page).click()
    await expect(
      page.getByRole('status').filter({ hasText: new RegExp(`${m('quiz.correctTitle')}|${m('quiz.wrongTitle')}`) }),
    ).toBeVisible()
  }
  await page.goto('/review')
  const names = await page.getByRole('heading', { level: 2 }).allTextContents()
  expect(names.map((n) => n.toLowerCase())).toEqual(['open and closed questions', 'ask follow-up questions'])
})

for (const size of [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
]) {
  test(`the primary action is in view without scrolling at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size)
    await signedIn(page)
    const id = await lessonId('Open and closed questions')

    await page.goto(`/lessons/${id}/1`)
    await expect(page.getByText(m('lesson.loading'))).toBeVisible()
    await expect(page.getByRole('link', { name: new RegExp(m('lesson.startQuiz')) })).toBeInViewport({ ratio: 1 })

    await page.goto(await quizUrl(id, 2, 'Which one is an open question?'))
    await choice(page, 'Did the release go well').click()
    await expect(check(page)).toBeInViewport({ ratio: 1 })
    await check(page).click()
    await expect(page.getByRole('button', { name: m('quiz.tryAgain') })).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('link', { name: m('quiz.continue') })).toBeInViewport({ ratio: 1 })
    const box = await page.getByRole('button', { name: m('quiz.tryAgain') }).boundingBox()
    expect(box!.height).toBeGreaterThanOrEqual(44)
  })
}

test('long answer options wrap, the letter stays on the first line', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  const admin = (await service.from('members').select('id').eq('is_admin', true).limit(1).single()).data!.id as string
  const id = await draftLesson({ title: `Long options ${crypto.randomUUID().slice(0, 6)}` })
  await insert('lesson_activities', { lesson_id: id, kind: 'video', position: 1, content: videoContent })
  const quiz = (await insert('lesson_activities', { lesson_id: id, kind: 'quiz', position: 2 })).id as string
  const [a, b] = [crypto.randomUUID(), crypto.randomUUID()]
  const long =
    'Ask the customer to describe, in their own words and with as much detail as they can give, what happened just before the error appeared on screen'
  const unbroken = 'https://example.test/' + 'x'.repeat(70)
  const q = (
    await insert('quiz_questions', {
      activity_id: quiz,
      lesson_id: id,
      kind: 'single_choice',
      position: 1,
      content: {
        prompt: 'Pick',
        choices: [
          { id: a, text: long },
          { id: b, text: unbroken },
        ],
      },
    })
  ).id as string
  await insert('quiz_question_keys', {
    question_id: q,
    lesson_id: id,
    key: { correct_choice_id: a, explanations: { [a]: 'yes', [b]: 'no' } },
  })
  await publish(id, admin)

  await signedIn(page)
  await page.goto(`/lessons/${id}/2`)
  const rows = page.getByRole('group', { name: m('quiz.choices') }).getByRole('button')
  await expect(rows).toHaveCount(2)
  for (const i of [0, 1]) {
    const row = rows.nth(i)
    const tile = await row.locator('span').first().boundingBox()
    const text = await row.locator('span').nth(1).boundingBox()
    expect(Math.abs(tile!.y - text!.y), `option ${i} letter aligns with the first line`).toBeLessThanOrEqual(6)
    expect(
      await row.evaluate((e) => e.scrollWidth - e.clientWidth),
      `option ${i} does not overflow`,
    ).toBeLessThanOrEqual(0)
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ).toBeLessThanOrEqual(0)
})

test('Done on the language screen returns to the profile, or home when nothing says otherwise', async ({ page }) => {
  await signedIn(page)
  await page.goto('/profile')
  await page.getByRole('link', { name: m('profile.language') }).click()
  await expect(page).toHaveURL(/\/language/)
  await page.getByRole('link', { name: m('language.done') }).click()
  await expect(page).toHaveURL(/\/profile$/)
  // The screen opened by itself, or with a target Onda does not know, goes home.
  for (const url of ['/language', '/language?next=https://evil.test', '/language?next=//evil.test']) {
    await page.goto(url)
    await expect(page.getByRole('link', { name: m('language.done') })).toHaveAttribute('href', '/')
  }
})

test('a review question the member never answered says so and opens its lesson', async ({ page }) => {
  await signedIn(page)
  const lesson = await lessonId('Open and closed questions')
  const { data } = await service.from('quiz_questions').select('id').eq('lesson_id', lesson).limit(1).single()
  await page.goto(`/review/${data!.id}`)
  await expect(page.getByText(m('review.notAnswered'))).toBeVisible()
  await expect(page.getByText(m('accessLost.title'))).toHaveCount(0)
  await expect(page.getByRole('link', { name: m('review.openLesson') })).toHaveAttribute('href', `/lessons/${lesson}`)
  // A question that does not exist keeps the unavailable message.
  await page.goto(`/review/${crypto.randomUUID()}`)
  await expect(page.getByText(m('accessLost.title'))).toBeVisible()
})
