import { expect, test, type Browser, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed } from '@/supabase/seed'
import { insert, lessonTree, service, update } from '@/tests/support/onda-db'
import { signInAs } from '@/tests/support/sign-in'
import { searchList } from '@/tests/support/search-list'

// Brand screenshots for docs/brand/screens/. Run: ONDA_SCREENSHOTS=1 pnpm exec playwright test screenshots --project=phone
test.skip(!process.env.ONDA_SCREENSHOTS, 'set ONDA_SCREENSHOTS=1')
test.use({ locale: 'en', extraHTTPHeaders: { 'Accept-Language': 'en' }, viewport: { width: 390, height: 844 } })
test.beforeAll(async () => {
  await seed()
})

type Messages = Record<string, Record<string, string>>
const en = JSON.parse(readFileSync('messages/en.json', 'utf8')) as Messages
const m = (key: string) => {
  const [group, name] = key.split('.')
  return en[group!]![name!]!
}
const OUT = 'docs/brand/screens'
const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true })

async function member() {
  const email = `shots-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  await update('members', { id: created.data.user.id }, { display_name: 'Lan' })
  return { email, password, id: created.data.user.id }
}

const choice = (page: Page, text: string) => page.getByRole('button', { name: new RegExp(text) })
const check = (page: Page) => page.getByRole('button', { name: m('quiz.check'), exact: true })
const player = async (page: Page, event: 'ready' | 'ended') => {
  await page.waitForFunction(() => Reflect.get(window, '__ondaPlayer') !== undefined)
  await page.evaluate((e) => Reflect.get(window, '__ondaPlayer')[e](), event)
}

async function visit(browser: Browser, baseURL: string, locale: 'en' | 'vi', width: number, name: string) {
  const context = await browser.newContext({
    baseURL,
    locale,
    extraHTTPHeaders: { 'Accept-Language': locale },
    viewport: { width, height: 844 },
  })
  const page = await context.newPage()
  await page.goto('/sign-in')
  await shot(page, `sign-in-${locale}-${width}`)
  const who = await member()
  await page.getByLabel(locale === 'en' ? m('signIn.email') : 'Email').fill(who.email)
  await page.getByLabel(locale === 'en' ? m('signIn.password') : 'Mật khẩu').fill(who.password)
  await page.locator('form button[type=submit]').click()
  await expect(page).toHaveURL(/\/$/)
  if (locale === 'vi' && width === 320) await shot(page, 'home-vi-320')
  const id = (await service.from('lessons').select('id').eq('title', 'Open and closed questions').single()).data!
    .id as string
  await page.goto(`/lessons/${id}/2`)
  await page.locator('[role=group] button').first().click()
  await shot(page, `${name}-${locale}-${width}`)
  await context.close()
}

// One course in each theme over the same nine lessons: three stages of three, four lessons done, so the marker stands inside a stage.
async function wideMaps(browser: Browser, baseURL: string) {
  const admin = (await service.from('members').select('id').eq('is_admin', true).limit(1).single()).data!.id as string
  const trees: Awaited<ReturnType<typeof lessonTree>>[] = []
  const titles = ['Greet', 'Listen', 'Ask', 'Rephrase', 'Pause', 'Probe', 'Thank', 'Agree', 'Close']
  for (const title of titles) {
    const t = await lessonTree({ publishedBy: admin })
    await update('lessons', { id: t.lessonId }, { title })
    trees.push(t)
  }
  const who = await member()
  for (const t of trees.slice(0, 4))
    for (const activityId of [t.videoId, t.quizId])
      await insert('activity_progress', { member_id: who.id, activity_id: activityId, lesson_id: t.lessonId })
  const context = await browser.newContext({
    baseURL,
    locale: 'en',
    extraHTTPHeaders: { 'Accept-Language': 'en' },
    viewport: { width: 1280, height: 800 },
  })
  const page = await context.newPage()
  await signInAs(page, who, baseURL)
  for (const theme of ['space', 'islands', 'mountains']) {
    const courseId = (
      await insert('courses', { title: 'Everyday conversations', status: 'published', audience: 'everyone', theme })
    ).id as string
    for (const [s, stage] of ['Opening', 'Listening', 'Closing'].entries()) {
      const lectureId = (await insert('lectures', { course_id: courseId, title: stage, position: s + 1 })).id as string
      for (const k of [0, 1, 2])
        await insert('lecture_lessons', {
          lecture_id: lectureId,
          course_id: courseId,
          lesson_id: trees[s * 3 + k]!.lessonId,
          position: k + 1,
        })
    }
    await page.goto(`/courses/${courseId}`)
    await expect(page.getByRole('heading', { level: 1, name: 'Everyday conversations' })).toBeVisible()
    await page.waitForTimeout(400)
    await shot(page, `course-map-wide-${theme}`)
    if (theme === 'space') {
      await page.setViewportSize({ width: 390, height: 844 })
      await page
        .getByRole('list', { name: m('courseMap.mapLabel') })
        .getByRole('button', { name: 'Listening' })
        .click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await page.screenshot({ path: `${OUT}/course-map-stage.png` })
      await page.keyboard.press('Escape')
      await page.setViewportSize({ width: 1280, height: 800 })
    }
  }
  await context.close()
}

test('capture brand screens', async ({ page, browser, baseURL }) => {
  test.setTimeout(180_000)
  await page.goto('/sign-in')
  await shot(page, 'sign-in')
  const who = await member()
  await signInAs(page, who, baseURL)

  // Empty review, before any attempt exists.
  await page.goto('/review')
  await expect(page.getByText(m('review.emptyTitle'))).toBeVisible()
  await shot(page, 'review-empty')

  await page.goto('/profile')
  await shot(page, 'profile')

  await page.goto('/lessons')
  await searchList(page, 'lessonList', 'Open and closed questions')
  await page.getByRole('link', { name: /Open and closed questions/ }).click()
  await player(page, 'ready')
  await shot(page, 'video')
  await player(page, 'ended')
  await expect(page.getByRole('heading', { level: 1, name: /open question|one-word answers/ })).toBeFocused()
  await shot(page, 'quiz-unanswered')

  await choice(page, 'Did the release go well').click()
  await check(page).click()
  await expect(page.getByText(m('quiz.rowWrong'))).toBeVisible()
  await shot(page, 'quiz-wrong')
  await page.getByRole('button', { name: m('quiz.tryAgain') }).click()
  await choice(page, 'What went well in the release').click()
  await check(page).click()
  await expect(page.getByText(m('quiz.correctTitle'))).toBeVisible()
  await shot(page, 'quiz-correct')

  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await choice(page, 'Move on to the next topic').click()
  await check(page).click()
  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await player(page, 'ended')
  await choice(page, 'What got in the way of the deadline').click()
  await check(page).click()
  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await expect(page).toHaveURL(/\/summary$/)
  await shot(page, 'summary')

  await page.getByRole('link', { name: m('summary.newPiece') }).click()
  await expect(page.getByRole('heading', { level: 1, name: m('ocean.title') })).toBeVisible()
  // The new coral grows in first; shoot the finished reef.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished),
    ),
  )
  await shot(page, 'my-ocean')
  await page.goBack()

  await page.getByRole('link', { name: m('summary.later') }).click()
  // The home page, with the coral this member just earned and the action naming the next lesson.
  await expect(page.getByRole('link', { name: m('home.keepLearning'), exact: true })).toBeVisible()
  await shot(page, 'home')
  await page
    .getByRole('navigation', { name: m('nav.label') })
    .getByRole('link', { name: m('nav.lessons') })
    .click()
  await expect(page.getByRole('heading', { level: 1, name: m('lessonList.title') })).toBeVisible()
  await shot(page, 'lesson-list')
  await searchList(page, 'lessonList', 'Open and closed questions')
  await page.getByRole('link', { name: 'Asking better questions' }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Asking better questions' })).toBeVisible()
  await shot(page, 'course-map')

  await wideMaps(browser, baseURL!)
  for (const width of [320, 1200]) await visit(browser, baseURL!, 'en', width, 'quiz')
  await visit(browser, baseURL!, 'vi', 390, 'quiz')
  await visit(browser, baseURL!, 'vi', 320, 'quiz')
})
