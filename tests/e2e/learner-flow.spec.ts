import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed, seedAccounts } from '@/supabase/seed'
import { draftLesson, insert, publish, service, update, videoContent } from '@/tests/support/onda-db'
import { quizUrl } from '@/tests/support/quiz-url'
import { signInAs } from '@/tests/support/sign-in'
import { searchList } from '@/tests/support/search-list'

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

type Who = { id: string; email: string; password: string }

// A fresh member per test: learning records are never deleted, so a reused member would resume mid-lesson.
async function newMember(): Promise<Who> {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  await update('members', { id: created.data.user.id }, { display_name: 'Lan' })
  return { id: created.data.user.id, email, password }
}

async function signOut(page: Page) {
  await page.goto('/profile')
  await page.getByRole('button', { name: m('profile.signOut') }).click()
  await expect(page).toHaveURL(/\/sign-in$/)
}

const lessonId = async (title: string) =>
  (await service.from('lessons').select('id').eq('title', title).single()).data!.id as string
const SAMPLE = 'Open and closed questions'
const OPEN = 'Which one is an open question?'

// The sample's first Quiz holds two questions and asks one of them.
const FIRST_QUIZ = [
  {
    prompt: OPEN,
    wrong: 'Did the release go well',
    other: 'Was the release on time',
    wrongWhy: 'It can be answered with one word, so it is closed.',
    right: 'What went well in the release',
    rightWhy: 'It asks for a description, so it invites a full answer.',
  },
  {
    prompt: 'A teammate gives one-word answers in a meeting. What is the best next step?',
    wrong: 'Move on to the next topic',
    other: 'Ask another yes or no question',
    wrongWhy: 'You lose the chance to learn what they think.',
    right: 'Ask "How do you see it',
    rightWhy: 'An open question gives room to explain.',
  },
]

// The test player (NEXT_PUBLIC_ONDA_E2E) exposes the events a real player reports. `time` takes the playback second
// and the video's length.
const player = async (page: Page, event: 'ready' | 'ended' | 'error' | 'time', seconds?: number, length?: number) => {
  await page.waitForFunction(() => Reflect.get(window, '__ondaPlayer') !== undefined)
  await page.evaluate(([e, s, l]) => Reflect.get(window, '__ondaPlayer')[e](s, l), [event, seconds, length] as const)
}

const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { level: 1, name })
const choice = (page: Page, text: string) => page.getByRole('button', { name: new RegExp(text) })
const check = (page: Page) => page.getByRole('button', { name: m('quiz.check'), exact: true })

// A next-action request is a Server Action call.
const isAction = (r: { method(): string; headers(): Record<string, string> }) =>
  r.method() === 'POST' && 'next-action' in r.headers()

const progressOf = async (memberId: string) =>
  (await service.from('activity_progress').select('activity_id').eq('member_id', memberId)).data ?? []
const attemptsOf = async (memberId: string) =>
  (await service.from('question_attempts').select('id').eq('member_id', memberId)).data ?? []

const activityAt = async (lessonId: string, position: number) =>
  (await service.from('lesson_activities').select('id').eq('lesson_id', lessonId).eq('position', position).single())
    .data!.id as string

test('a search finds each readable lesson with its course, never a draft; one tap opens a lesson (E01-REQ-01, E13-REQ-33)', async ({
  page,
}) => {
  await signInAs(page, seedAccounts.member)
  await page.goto('/lessons')
  for (const title of ['Ask follow-up questions', 'Questions that open a one-on-one', SAMPLE])
    await searchList(page, 'lessonList', title)
  await expect(page.getByRole('link', { name: 'Asking better questions' }).first()).toBeVisible()
  const search = page.getByRole('searchbox', { name: m('lessonList.search') })
  await search.fill('Listen before you ask (draft)')
  await expect(page.getByText(m('lessonList.noMatch'))).toBeVisible()

  await searchList(page, 'lessonList', SAMPLE)
  await page.getByRole('link', { name: new RegExp(SAMPLE) }).click()
  await expect(page).toHaveURL(/\/lessons\/[0-9a-f-]{36}\/1$/)
})

test('take, resume and review the four-activity sample (E01-REQ-02 to 17)', async ({ page }) => {
  const who = await newMember()
  const id = await lessonId(SAMPLE)
  await signInAs(page, who)
  await page.goto('/lessons')
  await searchList(page, 'lessonList', SAMPLE)
  await page.getByRole('link', { name: new RegExp(SAMPLE) }).click()

  // Activity 1: position, then the video ends and the first question takes focus.
  await expect(page.getByText('Step 1 of 4')).toBeVisible()

  // Captions follow the playback in the interface language, and the learner switches to the other seeded one.
  await player(page, 'ready')
  await player(page, 'time', 13)
  await expect(page.getByText('Try it. Ask what went well')).toBeVisible()
  await page.getByRole('combobox', { name: m('lesson.captions') }).selectOption('vi')
  await expect(page.getByText('Hãy hỏi điều gì đã diễn ra tốt')).toBeVisible()
  await player(page, 'time', 26)
  await expect(page.getByText('Dùng câu hỏi đóng để xác nhận')).toBeVisible()

  await player(page, 'ended')
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/2\\?draw=[0-9a-f-]{36}$`))
  const first = page.getByRole('heading', { level: 1 })
  await expect(first).toBeFocused()
  const prompt = await first.innerText()
  const asked = FIRST_QUIZ.find((q) => q.prompt === prompt)!
  await expect(page.getByText('Question 1 of 1')).toBeVisible()

  // A wrong choice, its own explanation, Continue still offered (E01-REQ-11.2), Try again, then the right choice.
  await choice(page, asked.wrong).click()
  await choice(page, asked.other).click()
  await choice(page, asked.wrong).click()
  await check(page).click()
  await expect(page.getByText(asked.wrongWhy)).toBeVisible()
  await expect(page.getByText('Not quite')).toBeVisible()
  await expect(page.getByText(asked.rightWhy)).toHaveCount(0)
  await expect(page.getByRole('link', { name: m('quiz.continue') })).toBeVisible()
  await page.getByRole('button', { name: m('quiz.tryAgain') }).click()
  await choice(page, asked.right).click()
  await check(page).click()
  await expect(page.getByText(m('quiz.correctTitle'))).toBeVisible()
  await expect(page.getByText(asked.rightWhy)).toBeVisible()
  await page.getByRole('link', { name: m('quiz.continue') }).click()

  // The first quiz led to the second video. Sign out, sign in, and resume there.
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/3$`))
  await expect(page.getByText('Step 3 of 4')).toBeVisible()
  expect(await progressOf(who.id)).toHaveLength(2)
  await signOut(page)
  await signInAs(page, who)
  await page.goto(`/lessons/${id}`)
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/3$`))
  await expect(page.getByText('Step 3 of 4')).toBeVisible()

  // Free order from the bar, and no summary while an activity is incomplete.
  await page.getByRole('link', { name: m('lesson.openActivity').replace('{n}', '4') }).click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/4\\?draw=[0-9a-f-]{36}$`))
  await expect(page.getByText('Question 1 of 1')).toBeVisible()
  await page.goto(`/lessons/${id}/summary`)
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/3\\?left=1$`))
  await expect(page.getByRole('status').filter({ hasText: m('lesson.leftVideo') })).toBeVisible()
  await page.getByRole('link', { name: m('lesson.startQuiz'), exact: false }).click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/4\\?draw=[0-9a-f-]{36}$`))

  // Video 3 was left unwatched: finish it, then the last quiz, then the summary.
  await page.goto(`/lessons/${id}/3`)
  await player(page, 'ended')
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/4\\?draw=[0-9a-f-]{36}$`))
  await choice(page, 'What got in the way of the deadline').click()
  await check(page).click()
  await expect(page.getByText(m('quiz.correctTitle'))).toBeVisible()
  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/summary$`))
  await expect(heading(page, `You finished “${SAMPLE}”.`)).toBeVisible()

  // Review: the question comes first, the earlier answer behind a reveal, replay available.
  await page.getByRole('link', { name: m('summary.later') }).click()
  await page
    .getByRole('navigation', { name: m('nav.label') })
    .getByRole('link', { name: m('nav.review') })
    .click()
  await expect(page).toHaveURL(/\/review$/)
  await page.getByRole('link', { name: prompt }).click()
  await expect(heading(page, prompt)).toBeVisible()
  await expect(page.getByText(m('quiz.rowEarlier'), { exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: m('quiz.replay'), exact: false })).toBeVisible()
  await page.getByRole('button', { name: m('review.reveal') }).click()
  await expect(page.getByText(m('quiz.rowEarlier'), { exact: true })).toBeVisible()
})

test('a video that ends before another video offers to play it (E01-REQ-06.1)', async ({ page }) => {
  const who = await newMember()
  const { id } = await twoVideoLesson()
  await signInAs(page, who)
  await page.goto(`/lessons/${id}/1`)
  await player(page, 'ended')
  await page.getByRole('link', { name: m('lesson.playNext') }).click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/2$`))
})

// The test player replaces the real one, so this proves the renewal flow around it, not the playback of the file.
// The playback itself is checked against Storage in the integration tests.
test('an uploaded video asks the server for a new link once after a playback error, then shows the error state (ADR-0013)', async ({
  page,
}) => {
  const id = await lessonId('Uploaded video sample')
  await signInAs(page, await newMember())
  await page.goto(`/lessons/${id}/1`)
  await expect(page.getByText(m('lesson.loading'))).toBeVisible()
  await page.waitForFunction(() => Reflect.get(window, '__ondaPlayer') !== undefined)
  await page.evaluate(() => Reflect.set(Reflect.get(window, '__ondaPlayer'), 'first', true))

  const renewed = page.waitForResponse((r) => isAction(r.request()))
  await player(page, 'error')
  await renewed
  // The player is mounted again with the new link: a new registration, with no mark.
  await page.waitForFunction(() => !Reflect.get(Reflect.get(window, '__ondaPlayer') ?? {}, 'first'))
  await expect(page.getByRole('alert').filter({ hasText: m('lesson.error') })).toHaveCount(0)

  await player(page, 'error')
  await expect(page.getByRole('alert').filter({ hasText: m('lesson.error') })).toBeVisible()
  await expect(page.getByRole('button', { name: m('lesson.retry') })).toBeVisible()
})

test('the video states: loading, error with Retry, save failed with Retry saving (E01-REQ-04.2, 08.1, 18.2)', async ({
  page,
}) => {
  const who = await newMember()
  const id = await lessonId(SAMPLE)
  await signInAs(page, who)
  await page.goto(`/lessons/${id}/1`)

  await expect(page.getByText(m('lesson.loading'))).toBeVisible()
  await expect(heading(page, SAMPLE)).toBeVisible()
  await expect(page.getByRole('link', { name: m('shell.lessons') })).toBeVisible()

  await player(page, 'error')
  await expect(page.getByRole('alert').filter({ hasText: m('lesson.error') })).toBeVisible()
  await expect(page.getByRole('link', { name: new RegExp(m('lesson.startQuiz')) })).toBeVisible()
  expect(await progressOf(who.id)).toEqual([])
  await page.getByRole('button', { name: m('lesson.retry') }).click()
  await expect(page.getByText(m('lesson.loading'))).toBeVisible()

  await page.route('**/*', (route) => (isAction(route.request()) ? route.abort() : route.continue()))
  await player(page, 'ended')
  await expect(page.getByRole('alert').filter({ hasText: m('quiz.saveFailed') })).toBeVisible()
  expect(await progressOf(who.id)).toEqual([])
  await page.unroute('**/*')
  await page.getByRole('button', { name: m('quiz.retrySave') }).click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/2\\?draw=[0-9a-f-]{36}$`))
  expect(await progressOf(who.id)).toHaveLength(1)
})

test('the quiz states: checking blocks a second submit; offline keeps the choice and retries (E01-REQ-09.4, 18.1, 18.3)', async ({
  page,
}) => {
  const who = await newMember()
  const { id } = await twoQuestionLesson()
  await signInAs(page, who)
  await page.goto(`/lessons/${id}/2`)

  await choice(page, 'Right').click()
  await page.route('**/*', async (route) => {
    if (!isAction(route.request())) return route.continue()
    await new Promise((r) => setTimeout(r, 1500))
    return route.continue()
  })
  await check(page).click()
  await expect(page.getByText(m('quiz.checking'))).toBeVisible()
  await expect(check(page)).toBeDisabled()
  await expect(page.getByText(m('quiz.correctTitle'))).toBeVisible()
  await page.unroute('**/*')
  expect(await attemptsOf(who.id)).toHaveLength(1)

  const next = new URL(page.url())
  next.searchParams.set('q', '2')
  await page.goto(next.href)
  await choice(page, 'Right').click()
  await page.route('**/*', (route) => (isAction(route.request()) ? route.abort() : route.continue()))
  await check(page).click()
  await expect(page.getByText(m('quiz.offline'))).toBeVisible()
  await expect(choice(page, 'Right')).toHaveAttribute('aria-pressed', 'true')
  await page.unroute('**/*')
  await page.getByRole('button', { name: m('quiz.retry'), exact: true }).click()
  await expect(page.getByText(m('quiz.correctTitle'))).toBeVisible()
  expect(await attemptsOf(who.id)).toHaveLength(2)
})

// A phone network drops the page's own background read just as the learner taps Continue. The next question must still open.
test('Continue opens the next question when a background read fails under it (BUG quiz-continue-returns-to-question)', async ({
  page,
}) => {
  const { id } = await twoQuestionLesson()
  await signInAs(page, await newMember())
  await page.goto(`/lessons/${id}/2`)

  // The draw is in the URL: a reload keeps the question.
  const title = page.getByRole('heading', { level: 1 })
  const prompt = await title.innerText()
  await page.reload()
  await expect(title).toHaveText(prompt)

  let dropRead = () => {}
  const dropped = new Promise<void>((resolve) => (dropRead = resolve))
  await page.route(`**/lessons/${id}/2**`, async (route) => {
    const request = route.request()
    if ('rsc' in request.headers() && !isAction(request)) {
      await dropped
      return route.abort()
    }
    // The next page answers only after the read failed, as on a slow server.
    if (request.isNavigationRequest() && request.url().includes('q=2')) {
      dropRead()
      await new Promise((r) => setTimeout(r, 1500))
    }
    return route.continue().catch(() => {})
  })
  await choice(page, 'Right').click()
  await check(page).click()
  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/2\\?draw=[0-9a-f-]{36}&q=2$`))
  await expect(page.getByText('Question 2 of 2')).toBeVisible()
  await expect(title).not.toHaveText(prompt)
})

test('an empty review list says so and links to the lessons (E01-REQ-16.1)', async ({ page }) => {
  await signInAs(page, await newMember())
  await page.goto('/review')
  await expect(page.getByText(m('review.emptyTitle'))).toBeVisible()
  await page.getByRole('link', { name: m('review.browse') }).click()
  await expect(page).toHaveURL(/\/lessons$/)
})

test('a lesson page sets a Content-Security-Policy whose frame hosts are the allow-list (E01-REQ-04.3)', async ({
  page,
}) => {
  await signInAs(page, seedAccounts.member)
  const response = await page.goto('/lessons')
  const policy = response!.headers()['content-security-policy'] ?? ''
  const frames = policy
    .split(';')
    .map((d) => d.trim().split(/\s+/))
    .find(([n]) => n === 'frame-src')!
    .slice(1)
  expect(frames.sort()).toEqual(['https://player.vimeo.com', 'https://www.youtube.com'])
})

// Item 1: the loading state ends on the player's ready signal, and no Onda mark ever takes a tap meant for the player.
test('the video loading state ends on ready and its mark never takes pointer events (BUG video-loading-never-ends)', async ({
  page,
}) => {
  const who = await newMember()
  await signInAs(page, who)
  await page.goto(`/lessons/${await lessonId(SAMPLE)}/1`)
  const slot = page.getByRole('group', { name: /^Video:/ })
  await expect(page.getByText(m('lesson.loading'))).toBeVisible()
  await expect(slot.locator('span[aria-hidden]')).toHaveCSS('pointer-events', 'none')
  await player(page, 'ready')
  await expect(page.getByText(m('lesson.loading'))).toHaveCount(0)
  const box = (await slot.boundingBox())!
  const top = await page.evaluate(
    ([x, y]) => document.elementFromPoint(x!, y!)?.tagName,
    [box.x + box.width / 2, box.y + box.height / 2],
  )
  expect(top).not.toBe('SPAN')
})

// Item 2: focus follows the learner through Check, Try again and Continue.
test('keyboard focus lands on the feedback after Check, then Tab reaches Try again, then Continue (BUG keyboard-focus-lost-after-check)', async ({
  page,
}) => {
  const who = await newMember()
  await signInAs(page, who)
  await page.goto(await quizUrl(await lessonId(SAMPLE), 2, OPEN))
  await choice(page, 'Did the release go well').focus()
  await page.keyboard.press('Space')
  await check(page).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status').filter({ hasText: m('quiz.wrongTitle') })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: m('quiz.tryAgain') })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: m('quiz.continue') })).toBeFocused()
  await page.getByRole('button', { name: m('quiz.tryAgain') }).press('Enter')
  await expect(heading(page, OPEN)).toBeFocused()
})

// Item 3: the reveal stays after Check, and focus follows it.
test('review keeps "show my earlier answer" after Check (BUG review-reveal-missing-after-check)', async ({ page }) => {
  const who = await newMember()
  await signInAs(page, who)
  await page.goto(await quizUrl(await lessonId(SAMPLE), 2, OPEN))
  await choice(page, 'Did the release go well').click()
  await check(page).click()
  await expect(page.getByText('Not quite')).toBeVisible()
  await page.goto('/review')
  await page.getByRole('link', { name: /Which one is an open question/ }).click()
  await choice(page, 'What went well in the release').click()
  await check(page).click()
  await expect(page.getByRole('status').filter({ hasText: m('quiz.correctTitle') })).toBeFocused()
  await page.getByRole('button', { name: m('review.reveal') }).click()
  const earlier = page.getByRole('status').filter({ hasText: 'Did the release go well' })
  await expect(earlier).toBeVisible()
  await expect(earlier).toBeFocused()
  await expect(page.getByRole('button', { name: m('review.reveal') })).toHaveCount(0)

  // The Onda mark leads home from a screen inside a lesson or a review.
  await page.getByRole('link', { name: m('shell.brand') }).click()
  await expect(page).toHaveURL(/\/$/)
})

// Item 4: a Continue that leads back to an unfinished activity says so.
test('Continue that returns to a skipped video says what is left (skipped video strands the learner)', async ({
  page,
}) => {
  const who = await newMember()
  const { id } = await twoVideoLesson()
  await signInAs(page, who)
  await page.goto(`/lessons/${id}/1`)
  await page.getByRole('link', { name: new RegExp(m('lesson.startQuiz')) }).click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/3\\?draw=[0-9a-f-]{36}$`))
  await choice(page, 'A$').click()
  await check(page).click()
  await expect(page.getByRole('link', { name: m('quiz.continue') })).toHaveCount(0)
  await page.getByRole('link', { name: m('lesson.finishVideo') }).click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/1\\?left=1$`))
  await expect(page.getByRole('status').filter({ hasText: m('lesson.leftVideo') })).toBeVisible()
  await page.goto(`/lessons/${id}/1`)
  await expect(page.getByText(m('lesson.leftVideo'))).toHaveCount(0)
  await expect(page.getByRole('link', { name: m('lesson.redoQuiz') })).toHaveAttribute('href', `/lessons/${id}/3`)

  // The video counts at 90% and plays on. The quiz is done, so Continue leads past it (BUG finished-quiz-opens-again-after-video).
  const onward = page.getByRole('link', { name: m('quiz.continue') })
  await player(page, 'time', 80, 100)
  await expect(onward).toHaveCount(0)
  await player(page, 'time', 90, 100)
  await expect(onward).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/1$`))
  expect(await progressOf(who.id)).toHaveLength(2)
  await player(page, 'ended')
  await page.getByRole('link', { name: m('lesson.playNext') }).click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/2$`))
  await player(page, 'time', 95, 100)
  await onward.click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/summary$`))
  expect(await attemptsOf(who.id)).toHaveLength(1)
})

// The quiz page read the progress before the video's save landed. The button goes through the summary, which reads it again.
test('Finish the video opens the summary when the video was saved meanwhile', async ({ page }) => {
  const who = await newMember()
  const { id } = await twoQuestionLesson()
  await signInAs(page, who)
  await page.goto(`/lessons/${id}/2`)
  await choice(page, 'Right').click()
  await check(page).click()
  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await expect(page.getByText('Question 2 of 2')).toBeVisible()
  await choice(page, 'Right').click()
  await check(page).click()
  const finishVideo = page.getByRole('link', { name: m('lesson.finishVideo') })
  await expect(finishVideo).toBeVisible()
  await insert('activity_progress', { member_id: who.id, lesson_id: id, activity_id: await activityAt(id, 1) })
  await finishVideo.click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/summary$`))
})

test('a video watched to 90% names the other video still to finish', async ({ page }) => {
  const who = await newMember()
  const { id } = await twoVideoLesson()
  await insert('activity_progress', { member_id: who.id, lesson_id: id, activity_id: await activityAt(id, 3) })
  await signInAs(page, who)
  await page.goto(`/lessons/${id}/2`)
  await player(page, 'time', 90, 100)
  await page.getByRole('link', { name: m('lesson.finishVideo') }).click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/1\\?left=1$`))
})

test('a video with no quiz after it never offers one, and names the video still to finish', async ({ page }) => {
  const who = await newMember()
  const { id } = await twoVideoLesson({ quizFirst: true })
  await insert('activity_progress', { member_id: who.id, lesson_id: id, activity_id: await activityAt(id, 1) })
  await signInAs(page, who)
  const toQuiz = page.getByRole('link', { name: m('lesson.startQuiz') })
  const finishVideo = page.getByRole('link', { name: m('lesson.finishVideo') })
  const onward = page.getByRole('link', { name: m('quiz.continue') })

  await page.goto(`/lessons/${id}/3`)
  await player(page, 'time', 90, 100)
  await expect(finishVideo).toBeVisible()
  await expect(toQuiz).toHaveCount(0)
  await finishVideo.click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/2\\?left=1$`))

  // This video is all that is left: nothing leads on until it counts.
  await player(page, 'ready')
  await expect(page.getByText(m('lesson.loading'))).toHaveCount(0)
  await expect(toQuiz.or(finishVideo).or(onward)).toHaveCount(0)
  await player(page, 'time', 90, 100)
  await onward.click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/summary$`))
})

test('a failed save at 90% is sent again while the video plays', async ({ page }) => {
  const who = await newMember()
  const { id } = await twoVideoLesson()
  await signInAs(page, who)
  await page.clock.install()
  await page.goto(`/lessons/${id}/1`)
  let sent = 0
  await page.route('**/*', (route) => {
    if (!isAction(route.request())) return route.continue()
    sent++
    return route.abort()
  })
  await player(page, 'time', 90, 100)
  await expect.poll(() => sent).toBe(1)
  await player(page, 'time', 91, 100)
  expect(sent).toBe(1)
  await page.unroute('**/*')
  await expect(async () => {
    await page.clock.fastForward(11_000)
    await player(page, 'time', 95, 100)
    expect(await progressOf(who.id)).toHaveLength(1)
  }).toPass()
})

// Only a right answer completes a quiz: a wrong one keeps the learner on it until each question asked is right.
test('a wrong answer does not complete the quiz; right answers lead to the summary', async ({ page }) => {
  const who = await newMember()
  const { id } = await twoQuestionLesson()
  await signInAs(page, who)
  await page.goto(`/lessons/${id}/1`)
  await player(page, 'ended')
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/2\\?draw=[0-9a-f-]{36}$`))
  const onward = page.getByRole('link', { name: m('quiz.continue') })
  const retake = page.getByRole('link', { name: m('lesson.finishQuiz') })

  await choice(page, 'Wrong').click()
  await check(page).click()
  await onward.click()
  await expect(page.getByText('Question 2 of 2')).toBeVisible()

  // The last question: Try again is the only way on.
  await choice(page, 'Wrong').click()
  await check(page).click()
  await expect(page.getByRole('button', { name: m('quiz.tryAgain') })).toBeVisible()
  await expect(onward).toHaveCount(0)
  await expect(retake).toHaveCount(0)
  await page.getByRole('button', { name: m('quiz.tryAgain') }).click()
  await choice(page, 'Right').click()
  await check(page).click()
  expect(await progressOf(who.id)).toHaveLength(1)

  // One question is still not right: the quiz opens again, unanswered.
  await retake.click()
  await expect(page.getByText('Question 1 of 2')).toBeVisible()
  await expect(check(page)).toBeDisabled()
  await expect(page.getByRole('status').filter({ hasText: m('lesson.leftQuiz') })).toBeVisible()
  await choice(page, 'Right').click()
  await check(page).click()
  await onward.click()
  await expect(page.getByText('Question 2 of 2')).toBeVisible()
  await choice(page, 'Right').click()
  await check(page).click()
  await onward.click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/summary$`))
  expect(await progressOf(who.id)).toHaveLength(2)
})

// Item 6: current, completed and upcoming segments each have their own colour.
test('the progress bar tells the current segment from completed and upcoming ones (progress bar)', async ({ page }) => {
  const who = await newMember()
  const id = await lessonId(SAMPLE)
  await signInAs(page, who)
  await page.goto(`/lessons/${id}/1`)
  await player(page, 'ended')
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/2\\?draw=[0-9a-f-]{36}$`))
  const colour = (n: number) =>
    page
      .getByRole('link', { name: m('lesson.openActivity').replace('{n}', String(n)) })
      .locator('span span')
      .evaluate((e) => getComputedStyle(e).backgroundColor)
  const [done, current, upcoming] = [await colour(1), await colour(2), await colour(3)]
  expect(new Set([done, current, upcoming]).size).toBe(3)
})

// A Video, then a Quiz that asks both its questions, published.
async function twoQuestionLesson() {
  const admin = await service.from('members').select('id').eq('is_admin', true).limit(1).single()
  const id = await draftLesson({ title: `Two questions ${crypto.randomUUID().slice(0, 6)}` })
  await insert('lesson_activities', { lesson_id: id, kind: 'video', position: 1, content: videoContent })
  const content = { questions_shown: 2 }
  const quiz = (await insert('lesson_activities', { lesson_id: id, kind: 'quiz', position: 2, content })).id as string
  for (const position of [1, 2]) {
    const [a, b] = [crypto.randomUUID(), crypto.randomUUID()]
    const choices = [
      { id: a, text: 'Right' },
      { id: b, text: 'Wrong' },
    ]
    const q = (
      await insert('quiz_questions', {
        activity_id: quiz,
        lesson_id: id,
        kind: 'single_choice',
        position,
        content: { prompt: `Question ${position}`, choices },
      })
    ).id as string
    await insert('quiz_question_keys', {
      question_id: q,
      lesson_id: id,
      key: { correct_choice_id: a, explanations: { [a]: 'yes', [b]: 'no' } },
    })
  }
  await publish(id, admin.data!.id as string)
  return { id }
}

// Two videos then a quiz, published, for the video-to-video offer. `quizFirst` puts the quiz before them.
async function twoVideoLesson({ quizFirst = false } = {}) {
  const admin = await service.from('members').select('id').eq('is_admin', true).limit(1).single()
  const id = await draftLesson({ title: `Two videos ${crypto.randomUUID().slice(0, 6)}` })
  await insert('lesson_activities', {
    lesson_id: id,
    kind: 'video',
    position: quizFirst ? 2 : 1,
    content: videoContent,
  })
  await insert('lesson_activities', {
    lesson_id: id,
    kind: 'video',
    position: quizFirst ? 3 : 2,
    content: videoContent,
  })
  const quiz = (await insert('lesson_activities', { lesson_id: id, kind: 'quiz', position: quizFirst ? 1 : 3 }))
    .id as string
  const [a, b] = [crypto.randomUUID(), crypto.randomUUID()]
  const q = (
    await insert('quiz_questions', {
      activity_id: quiz,
      lesson_id: id,
      kind: 'single_choice',
      position: 1,
      content: {
        prompt: 'Pick',
        choices: [
          { id: a, text: 'A' },
          { id: b, text: 'B' },
        ],
      },
    })
  ).id as string
  await insert('quiz_question_keys', {
    question_id: q,
    lesson_id: id,
    key: { correct_choice_id: a, explanations: { [a]: 'yes', [b]: 'no' } },
  })
  await publish(id, admin.data!.id as string)
  return { id }
}

test('a learner skips the optional quiz of a lesson and reaches the summary', async ({ page }) => {
  const who = await newMember()
  const { id } = await twoQuestionLesson()
  await update('lesson_activities', { lesson_id: id, kind: 'quiz' }, { is_optional: true })
  await signInAs(page, who)
  await page.goto(`/lessons/${id}/1`)
  await player(page, 'ended')
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/2\\?draw=[0-9a-f-]{36}$`))
  await page.getByRole('link', { name: m('lesson.skipOptional'), exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/summary$`))
  expect(await progressOf(who.id)).toHaveLength(1)
  expect(await attemptsOf(who.id)).toHaveLength(0)
})
