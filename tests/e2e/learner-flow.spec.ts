import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed, seedAccounts } from '@/supabase/seed'
import { draftLesson, insert, lessonTree, publish, service, update, videoContent } from '@/tests/support/onda-db'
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

const lessonId = async (title: string) => (await service.from('lessons').select('id').eq('title', title).single()).data!.id as string
const SAMPLE = 'Open and closed questions'

// The test player (NEXT_PUBLIC_ONDA_E2E) exposes the events a real player reports. `time` takes the playback second.
const player = async (page: Page, event: 'ready' | 'ended' | 'error' | 'time', seconds?: number) => {
  await page.waitForFunction(() => Reflect.get(window, '__ondaPlayer') !== undefined)
  await page.evaluate(([e, s]) => Reflect.get(window, '__ondaPlayer')[e!](s), [event, seconds] as const)
}

const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { level: 1, name })
const choice = (page: Page, text: string) => page.getByRole('button', { name: new RegExp(text) })
const check = (page: Page) => page.getByRole('button', { name: m('quiz.check'), exact: true })

// A next-action request is a Server Action call.
const isAction = (r: { method(): string; headers(): Record<string, string> }) => r.method() === 'POST' && 'next-action' in r.headers()

const progressOf = async (memberId: string) => (await service.from('activity_progress').select('activity_id').eq('member_id', memberId)).data ?? []
const attemptsOf = async (memberId: string) => (await service.from('question_attempts').select('id').eq('member_id', memberId)).data ?? []

test('the list shows the course, its lectures and lessons, then the other lessons; one tap opens a lesson (E01-REQ-01)', async ({ page }) => {
  await signInAs(page, seedAccounts.member)
  await page.goto('/lessons')
  const names = await page.locator('h2, h3, a[href^="/lessons/"]').evaluateAll((els) => els.map((e) => e.querySelector('span')?.textContent ?? e.textContent ?? ''))
  const at = (text: string) => names.findIndex((n) => n.startsWith(text))
  expect(at('Asking better questions')).toBeGreaterThanOrEqual(0)
  expect(at('Asking better questions')).toBeLessThan(at('Open questions'))
  expect(at('Open questions')).toBeLessThan(at('Open and closed questions'))
  expect(at('Open and closed questions')).toBeLessThan(at('Follow-up questions'))
  expect(at('Follow-up questions')).toBeLessThan(at('Ask follow-up questions'))
  expect(at('Ask follow-up questions')).toBeLessThan(at(m('lessonList.otherLessons')))
  expect(at(m('lessonList.otherLessons'))).toBeLessThan(at('Questions that open a one-on-one'))
  expect(at('Listen before you ask (draft)')).toBe(-1)

  await page.getByRole('link', { name: new RegExp(SAMPLE) }).click()
  await expect(page).toHaveURL(/\/lessons\/[0-9a-f-]{36}\/1$/)
})

test('a member who resumes straight into a quiz lands on its question (E01-REQ-02)', async ({ page }) => {
  const who = await newMember()
  const id = await lessonId(SAMPLE)
  await signInAs(page, who)
  await page.goto(`/lessons/${id}/2`)
  await expect(heading(page, 'Which one is an open question?')).toBeVisible()
})

test('take, resume and review the four-activity sample (E01-REQ-02 to 17)', async ({ page }) => {
  const who = await newMember()
  const id = await lessonId(SAMPLE)
  await signInAs(page, who)
  await page.goto('/lessons')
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
  const first = heading(page, 'Which one is an open question?')
  await expect(first).toBeFocused()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/2$`))

  // A wrong choice, its own explanation, Try again, then the right choice.
  await choice(page, 'Did the release go well').click()
  await choice(page, 'Was the release on time').click()
  await choice(page, 'Did the release go well').click()
  await check(page).click()
  await expect(page.getByText('It can be answered with one word, so it is closed.')).toBeVisible()
  await expect(page.getByText('Not quite')).toBeVisible()
  await expect(page.getByText('It asks for a description')).toHaveCount(0)
  await page.getByRole('button', { name: m('quiz.tryAgain') }).click()
  await choice(page, 'What went well in the release').click()
  await check(page).click()
  await expect(page.getByText(m('quiz.correctTitle'))).toBeVisible()
  await expect(page.getByText('It asks for a description, so it invites a full answer.')).toBeVisible()

  // Question 2 answered wrong: Continue stays offered, with no replay (E01-REQ-11.2).
  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await expect(page.getByText('Question 2 of 2')).toBeVisible()
  await choice(page, 'Move on to the next topic').click()
  await check(page).click()
  await expect(page.getByRole('button', { name: m('quiz.tryAgain') })).toBeVisible()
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
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/4$`))
  await expect(page.getByText('Question 1 of 1')).toBeVisible()
  await page.goto(`/lessons/${id}/summary`)
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/3\\?left=1$`))
  await expect(page.getByRole('status').filter({ hasText: m('lesson.leftVideo') })).toBeVisible()
  await page.getByRole('link', { name: m('lesson.startQuiz'), exact: false }).click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/4$`))

  // Video 3 was left unwatched: finish it, then the last quiz, then the summary.
  await page.goto(`/lessons/${id}/3`)
  await player(page, 'ended')
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/4$`))
  await choice(page, 'What got in the way of the deadline').click()
  await check(page).click()
  await expect(page.getByText(m('quiz.correctTitle'))).toBeVisible()
  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/summary$`))
  await expect(heading(page, `You finished “${SAMPLE}”.`)).toBeVisible()

  // Review: the question comes first, the earlier answer behind a reveal, replay available.
  await page.getByRole('link', { name: m('summary.review') }).click()
  await expect(page).toHaveURL(/\/review$/)
  await page.getByRole('link', { name: /Which one is an open question/ }).click()
  await expect(heading(page, 'Which one is an open question?')).toBeVisible()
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
test('an uploaded video asks the server for a new link once after a playback error, then shows the error state (ADR-0013)', async ({ page }) => {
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

test('the video states: loading, error with Retry, save failed with Retry saving (E01-REQ-04.2, 08.1, 18.2)', async ({ page }) => {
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
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/2$`))
  expect(await progressOf(who.id)).toHaveLength(1)
})

test('the quiz states: checking blocks a second submit; offline keeps the choice and retries (E01-REQ-09.4, 18.1, 18.3)', async ({ page }) => {
  const who = await newMember()
  const id = await lessonId(SAMPLE)
  await signInAs(page, who)
  await page.goto(`/lessons/${id}/2`)

  await choice(page, 'What went well in the release').click()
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

  await page.goto(`/lessons/${id}/2?q=2`)
  await choice(page, 'Ask "How do you see it').click()
  await page.route('**/*', (route) => (isAction(route.request()) ? route.abort() : route.continue()))
  await check(page).click()
  await expect(page.getByText(m('quiz.offline'))).toBeVisible()
  await expect(choice(page, 'Ask "How do you see it')).toHaveAttribute('aria-pressed', 'true')
  await page.unroute('**/*')
  await page.getByRole('button', { name: m('quiz.retry'), exact: true }).click()
  await expect(page.getByText(m('quiz.correctTitle'))).toBeVisible()
  expect(await attemptsOf(who.id)).toHaveLength(2)
})

test('an empty review list says so and links to the lessons (E01-REQ-16.1)', async ({ page }) => {
  await signInAs(page, await newMember())
  await page.goto('/review')
  await expect(page.getByText(m('review.emptyTitle'))).toBeVisible()
  await page.getByRole('link', { name: m('review.browse') }).click()
  await expect(page).toHaveURL(/\/lessons$/)
})

test('an admin opens a draft by its link and sees the learner screens (E01-REQ-22.1)', async ({ page }) => {
  const id = await lessonId('Listen before you ask (draft)')
  await signInAs(page, seedAccounts.admin)
  await page.goto(`/lessons/${id}`)
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/1$`))
  await expect(heading(page, 'Listen before you ask (draft)')).toBeVisible()
  await expect(page.getByText(m('lesson.preview'))).toBeVisible()
})

test('a member who loses the lesson sees the access-lost state and no lesson content (E01-REQ-19.1)', async ({ page }) => {
  const who = await newMember()
  const admin = await service.from('members').select('id').eq('is_admin', true).limit(1).single()
  const t = await lessonTree({ publishedBy: admin.data!.id as string })
  await update('lessons', { id: t.lessonId }, { title: 'Soon gone' })
  await signInAs(page, who)
  await page.goto(`/lessons/${t.lessonId}/1`)
  await expect(heading(page, 'Soon gone')).toBeVisible()
  await update('lessons', { id: t.lessonId }, { is_deleted: true })
  await page.goto(`/lessons/${t.lessonId}/1`)
  await expect(heading(page, m('accessLost.title'))).toBeVisible()
  await expect(page.getByText('Soon gone')).toHaveCount(0)
})

test('a lesson page sets a Content-Security-Policy whose frame hosts are the allow-list (E01-REQ-04.3)', async ({ page }) => {
  await signInAs(page, seedAccounts.member)
  const response = await page.goto('/lessons')
  const policy = response!.headers()['content-security-policy'] ?? ''
  const frames = policy.split(';').map((d) => d.trim().split(/\s+/)).find(([n]) => n === 'frame-src')!.slice(1)
  expect(frames.sort()).toEqual(['https://player.vimeo.com', 'https://www.youtube.com'])
})

// Item 1: the loading state ends on the player's ready signal, and no Onda mark ever takes a tap meant for the player.
test('the video loading state ends on ready and its mark never takes pointer events (BUG video-loading-never-ends)', async ({ page }) => {
  const who = await newMember()
  await signInAs(page, who)
  await page.goto(`/lessons/${await lessonId(SAMPLE)}/1`)
  const slot = page.getByRole('group', { name: /^Video:/ })
  await expect(page.getByText(m('lesson.loading'))).toBeVisible()
  await expect(slot.locator('span[aria-hidden]')).toHaveCSS('pointer-events', 'none')
  await player(page, 'ready')
  await expect(page.getByText(m('lesson.loading'))).toHaveCount(0)
  const box = (await slot.boundingBox())!
  const top = await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.tagName, [box.x + box.width / 2, box.y + box.height / 2])
  expect(top).not.toBe('SPAN')
})

// Item 2: focus follows the learner through Check, Try again and Continue.
test('keyboard focus lands on the feedback after Check, then Tab reaches Try again, then Continue (BUG keyboard-focus-lost-after-check)', async ({ page }) => {
  const who = await newMember()
  await signInAs(page, who)
  await page.goto(`/lessons/${await lessonId(SAMPLE)}/2`)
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
  await expect(heading(page, 'Which one is an open question?')).toBeFocused()
})

// Item 3: the reveal stays after Check, and focus follows it.
test('review keeps "show my earlier answer" after Check (BUG review-reveal-missing-after-check)', async ({ page }) => {
  const who = await newMember()
  await signInAs(page, who)
  await page.goto(`/lessons/${await lessonId(SAMPLE)}/2`)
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
})

// Item 4: a Continue that leads back to an unfinished activity says so.
test('Continue that returns to a skipped video says what is left (skipped video strands the learner)', async ({ page }) => {
  const who = await newMember()
  const { id } = await twoVideoLesson()
  await signInAs(page, who)
  await page.goto(`/lessons/${id}/1`)
  await page.getByRole('link', { name: new RegExp(m('lesson.startQuiz')) }).click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/3$`))
  await choice(page, '^A').click()
  await check(page).click()
  await page.getByRole('link', { name: m('quiz.continue') }).click()
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/1`))
  await expect(page.getByRole('status').filter({ hasText: m('lesson.leftVideo') })).toBeVisible()
  await page.goto(`/lessons/${id}/1`)
  await expect(page.getByText(m('lesson.leftVideo'))).toHaveCount(0)
})

test('a draft preview says nothing is saved (admin preview)', async ({ page }) => {
  const id = await lessonId('Listen before you ask (draft)')
  await signInAs(page, seedAccounts.admin)
  await page.goto(`/lessons/${id}/1`)
  await expect(page.getByText(m('lesson.preview'))).toBeVisible()
  await page.goto(`/lessons/${id}/2`)
  await expect(page.getByText(m('lesson.preview'))).toBeVisible()
})

// Item 6: current, completed and upcoming segments each have their own colour.
test('the progress bar tells the current segment from completed and upcoming ones (progress bar)', async ({ page }) => {
  const who = await newMember()
  const id = await lessonId(SAMPLE)
  await signInAs(page, who)
  await page.goto(`/lessons/${id}/1`)
  await player(page, 'ended')
  await expect(page).toHaveURL(new RegExp(`/lessons/${id}/2$`))
  const colour = (n: number) =>
    page.getByRole('link', { name: m('lesson.openActivity').replace('{n}', String(n)) }).locator('span span').evaluate((e) => getComputedStyle(e).backgroundColor)
  const [done, current, upcoming] = [await colour(1), await colour(2), await colour(3)]
  expect(new Set([done, current, upcoming]).size).toBe(3)
})

// Two videos then a quiz, published, for the video-to-video offer.
async function twoVideoLesson() {
  const admin = await service.from('members').select('id').eq('is_admin', true).limit(1).single()
  const id = await draftLesson({ title: `Two videos ${crypto.randomUUID().slice(0, 6)}` })
  await insert('lesson_activities', { lesson_id: id, kind: 'video', position: 1, content: videoContent })
  await insert('lesson_activities', { lesson_id: id, kind: 'video', position: 2, content: videoContent })
  const quiz = (await insert('lesson_activities', { lesson_id: id, kind: 'quiz', position: 3 })).id as string
  const [a, b] = [crypto.randomUUID(), crypto.randomUUID()]
  const q = (await insert('quiz_questions', { activity_id: quiz, lesson_id: id, kind: 'single_choice', position: 1, content: { prompt: 'Pick', choices: [{ id: a, text: 'A' }, { id: b, text: 'B' }] } })).id as string
  await insert('quiz_question_keys', { question_id: q, lesson_id: id, key: { correct_choice_id: a, explanations: { [a]: 'yes', [b]: 'no' } } })
  await publish(id, admin.data!.id as string)
  return { id }
}
