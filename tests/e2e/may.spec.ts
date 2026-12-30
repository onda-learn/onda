import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed } from '@/supabase/seed'
import { FAKE_DRAFT, FAKE_LONG_REPLY, FAKE_MARKDOWN_REPLY, FAKE_REPLY } from '@/tests/support/fake-model'
import { service, update } from '@/tests/support/onda-db'
import { signInAs } from '@/tests/support/sign-in'
import { searchList } from '@/tests/support/search-list'

// The one journey with Mây. It runs on its own copy of the app, with a worker and a fake model (playwright.config.ts).
type Messages = Record<string, Record<string, string>>
const en = JSON.parse(readFileSync('messages/en.json', 'utf8')) as Messages
const m = (key: string) => {
  const [group, name] = key.split('.')
  return en[group!]![name!]!
}

test.use({ locale: 'en', extraHTTPHeaders: { 'Accept-Language': 'en' }, viewport: { width: 390, height: 844 } })
test.beforeAll(async () => {
  await seed()
})

const SHOTS = process.env.ONDA_SCREENSHOTS ? 'docs/testing/screenshots/2026-12-22-may-chat' : null
const shot = (page: Page, name: string) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png` }) : undefined)

// A member who has met Mây already, unless `new` is set: the first meeting opens by itself on a new learner's first home page.
async function newMember(options: { new?: boolean; nickname?: string } = {}) {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  await update(
    'members',
    { id: created.data.user.id },
    { display_name: 'Lan', ...(options.nickname ? { nickname: options.nickname } : {}) },
  )
  if (!options.new)
    await service.from('agent_conversations').insert({ member_id: created.data.user.id, agent_key: 'may' })
  return { id: created.data.user.id, email, password }
}

// The test player (NEXT_PUBLIC_ONDA_E2E) exposes the events a real player reports.
const playerReady = async (page: Page) => {
  await page.waitForFunction(() => Reflect.get(window, '__ondaPlayer') !== undefined)
  await page.evaluate(() => Reflect.get(window, '__ondaPlayer').ready())
}

// The conversation as written: a skill load and a tool result are steps of a run, not part of what the learner reads.
const messagesOf = async (memberId: string) =>
  (
    (await service.from('agent_messages').select('role, content, context').eq('member_id', memberId).order('seq'))
      .data ?? []
  ).filter((x) => x.role === 'user' || (x.content as { type: string }[]).some((part) => part.type === 'text'))
const latestRun = async (memberId: string) =>
  (
    await service
      .from('agent_runs')
      .select('status')
      .eq('member_id', memberId)
      .order('created_at', { ascending: false })
      .limit(1)
  ).data?.[0]

test('a learner asks Mây on a video, reads the reply as it is written, stops one, and finds the conversation after a reload (E04-REQ-25, 26)', async ({
  page,
}) => {
  const who = await newMember()
  await signInAs(page, who)
  await page.goto('/lessons')
  await searchList(page, 'lessonList', 'Open and closed questions')
  await page.getByRole('link', { name: /Open and closed questions/ }).click()
  await expect(page).toHaveURL(/\/lessons\/[0-9a-f-]{36}\/1$/)
  await playerReady(page)

  // The card: one row, then the quick choices and the reply in place.
  await page.getByRole('button', { name: new RegExp(m('companion.askTitle')) }).click()
  const card = page.getByRole('complementary', { name: m('companion.name') })
  await shot(page, 'real-lesson-card')
  await card.getByRole('button', { name: m('companion.choiceExplain') }).click()
  await expect(card).toContainText(FAKE_REPLY.parts[0]!.trim())
  await expect(card).toContainText(FAKE_REPLY.text)

  // The same thread in the full-screen conversation.
  await card.getByRole('button', { name: m('companion.openChat') }).click()
  const dialog = page.getByRole('dialog')
  const thread = dialog.getByRole('log')
  await expect(thread).toContainText(m('companion.choiceExplain'))
  await expect(thread).toContainText(FAKE_REPLY.text)

  // A typed question: the reply streams, the composer cannot send, and stop ends the run.
  const field = dialog.getByRole('textbox', { name: m('companion.message') })
  await field.fill('Tell me more, slowly')
  await field.press('Enter')
  const stop = dialog.getByRole('button', { name: m('companion.stop') })
  await expect(stop).toBeVisible()
  await expect(dialog.getByRole('button', { name: m('companion.send') })).toBeHidden()
  await expect(thread).toContainText(FAKE_LONG_REPLY.first)
  await shot(page, 'real-conversation-replying')
  await stop.click()
  await expect(dialog.getByRole('button', { name: m('companion.send') })).toBeVisible()
  await expect.poll(async () => (await latestRun(who.id))?.status).toBe('cancelled')
  await expect(thread).toContainText(FAKE_LONG_REPLY.first)

  // The record: what the quick choice stored and sent, and the reply and the partial reply as Mây's messages.
  const stored = await messagesOf(who.id)
  expect(stored.map((s) => s.role)).toEqual(['user', 'assistant', 'user', 'assistant'])
  expect(stored[0]).toMatchObject({
    content: [{ type: 'text', text: 'Explain this part.' }],
    context: { step: 'video', choice: 'explain' },
  })
  expect(stored[2]).toMatchObject({
    content: [{ type: 'text', text: 'Tell me more, slowly' }],
    context: { step: 'video' },
  })

  // A reload restores the same conversation, with no other run started.
  await page.reload()
  await page.getByRole('button', { name: new RegExp(m('companion.askTitle')) }).click()
  await page
    .getByRole('complementary', { name: m('companion.name') })
    .getByRole('button', { name: m('companion.openChat') })
    .click()
  const again = page.getByRole('dialog').getByRole('log')
  await expect(again).toContainText(m('companion.choiceExplain'))
  await expect(again).toContainText(FAKE_REPLY.text)
  await expect(again).toContainText('Tell me more, slowly')
  await expect(again).toContainText(FAKE_LONG_REPLY.first)
  await shot(page, 'real-conversation-reload')
  expect(await messagesOf(who.id)).toHaveLength(4)

  // On the quiz, the hint count comes from the stored messages: a reload keeps it.
  await page.reload()
  await page.getByRole('link', { name: new RegExp(m('lesson.startQuiz')) }).click()
  await expect(page).toHaveURL(/\/lessons\/[0-9a-f-]{36}\/2\?draw=[0-9a-f-]{36}$/)
  await page.getByRole('button', { name: new RegExp(m('companion.askTitle')) }).click()
  const quizCard = page.getByRole('complementary', { name: m('companion.name') })
  await expect(quizCard.locator('[data-choice]').first()).toContainText('1/2')
  await quizCard.locator('[data-choice]').first().click()
  await expect(quizCard).toContainText(FAKE_REPLY.text)
  await expect(quizCard.locator('[data-choice]').first()).toContainText('2/2')
  await page.reload()
  await page.getByRole('button', { name: new RegExp(m('companion.askTitle')) }).click()
  await expect(
    page
      .getByRole('complementary', { name: m('companion.name') })
      .locator('[data-choice]')
      .first(),
  ).toContainText('2/2')

  // On the home page, Mây is a control that opens a conversation with no lesson. A reload keeps it, and closing returns focus to the control.
  await page.goto('/')
  const control = page.getByRole('button', { name: m('companion.askTitle') })
  await control.click()
  const home = page.getByRole('dialog')
  await expect(home.getByRole('button', { name: m('companion.backToHome') })).toBeVisible()
  await expect(home.getByRole('log')).toContainText(m('companion.openingHome'))
  await home.getByRole('button', { name: m('companion.suggestHomeA') }).click()
  await expect(home.getByRole('log')).toContainText(FAKE_REPLY.text)
  await shot(page, 'real-home-conversation')
  const sent = (await messagesOf(who.id)).slice(6)
  expect(sent.map((x) => x.role)).toEqual(['user', 'assistant'])
  expect(sent[0]).toMatchObject({ context: { step: 'home' } })
  await page.reload()
  // A tap on Mây's line opens the conversation too, not only one on the picture.
  const line = (await page.locator('[data-greeting-line]').boundingBox())!
  await page.touchscreen.tap(line.x + line.width / 2, line.y + line.height / 2)
  const again2 = page.getByRole('dialog').getByRole('log')
  await expect(again2).toContainText(m('companion.suggestHomeA'))
  await expect(again2).toContainText(FAKE_REPLY.text)
  expect(await messagesOf(who.id)).toHaveLength(8)
  await page
    .getByRole('dialog')
    .getByRole('button', { name: m('companion.backToHome') })
    .click()
  await expect(page.getByRole('button', { name: m('companion.askTitle') })).toBeFocused()
})

// A conversation outside lessons, stored as if it ran over days: the messages of `days` ago, oldest first.
async function storedConversation(memberId: string, groups: { daysAgo: number; count: number }[]) {
  const existing = await service
    .from('agent_conversations')
    .select('id')
    .eq('member_id', memberId)
    .eq('agent_key', 'may')
    .is('lesson_id', null)
    .maybeSingle()
  const conversation = existing.data
    ? existing
    : await service.from('agent_conversations').insert({ member_id: memberId, agent_key: 'may' }).select('id').single()
  const run = await service
    .from('agent_runs')
    .insert({
      conversation_id: conversation.data!.id,
      member_id: memberId,
      agent_key: 'may',
      definition_hash: 'seed',
      status: 'completed',
      finished_at: new Date().toISOString(),
    })
    .select('id')
    .single()
  let n = 0
  const rows = groups.flatMap(({ daysAgo, count }) =>
    Array.from({ length: count }, () => {
      n++
      return {
        id: crypto.randomUUID(),
        conversation_id: conversation.data!.id,
        member_id: memberId,
        run_id: run.data!.id,
        role: n % 2 ? 'user' : 'assistant',
        content: [{ type: 'text', text: `msg-${n}` }],
        ...(n % 2 ? { context: { step: 'home' } } : {}),
        created_at: new Date(Date.now() - daysAgo * 86_400_000 - 1000).toISOString(),
      }
    }),
  )
  expect((await service.from('agent_messages').insert(rows)).error).toBeNull()
  return n
}

test('one conversation outside lessons opens from four screens, shows its days, loads older messages and speaks first on a later day (E10-REQ-40 to 43)', async ({
  page,
}) => {
  const who = await newMember()
  // 45 messages on three days: the newest 30 are two days, and the 15 older ones are a third.
  const last = await storedConversation(who.id, [
    { daysAgo: 2, count: 15 },
    { daysAgo: 1, count: 15 },
    { daysAgo: 0, count: 15 },
  ])
  await signInAs(page, who)

  const entries = [
    { path: '/ocean', back: 'companion.backToOcean' },
    { path: '/review', back: 'companion.backToReview' },
    { path: '/profile', back: 'companion.backToProfile' },
    { path: '/', back: 'companion.backToHome' },
  ]
  for (const entry of entries) {
    await page.goto(entry.path)
    const control = page.getByRole('button', { name: m('companion.askTitle') })
    await control.click()
    const dialog = page.getByRole('dialog')
    const log = dialog.getByRole('log')
    // It opens at the newest message, under today's line, and nothing about the page it came from changes it.
    await expect(log).toContainText(`msg-${last}`)
    await expect(dialog.getByRole('separator')).toHaveCount(2)
    await expect(dialog.getByRole('button', { name: m(entry.back) })).toBeVisible()
    if (entry.path === '/') {
      // Older messages load as the learner scrolls up, and a third day line comes with them.
      await expect(log).not.toContainText(/msg-1(?!\d)/)
      await log.evaluate((el) => void (el.parentElement!.scrollTop = 0))
      await expect(dialog.getByRole('separator')).toHaveCount(3)
      await expect(log).toContainText(/msg-1(?!\d)/)
      await expect(dialog.getByRole('button', { name: m('companion.earlier') })).toBeHidden()
    }
    await dialog.getByRole('button', { name: m(entry.back) }).click()
    await expect(control).toBeFocused()
  }
  // Nothing was written by opening it: the last message is from today.
  expect(await messagesOf(who.id)).toHaveLength(last)

  // A learner back on a later day: Mây writes one line, once.
  const away = await newMember()
  const before = await storedConversation(away.id, [{ daysAgo: 3, count: 2 }])
  await signInAs(page, away)
  await page.goto('/')
  await page.getByRole('button', { name: m('companion.askTitle') }).click()
  const log = page.getByRole('dialog').getByRole('log')
  await expect(log).toContainText(FAKE_REPLY.text)
  await expect(page.getByRole('dialog').getByRole('separator')).toHaveCount(2)
  await expect.poll(async () => (await messagesOf(away.id)).length).toBe(before + 1)
  const stored = await messagesOf(away.id)
  expect(stored.filter((x) => x.role === 'user')).toHaveLength(1)
  expect(stored.at(-1)).toMatchObject({ role: 'assistant', content: [{ type: 'text', text: FAKE_REPLY.text }] })
  // Closed and opened again, and after a reload: no second line.
  await page
    .getByRole('dialog')
    .getByRole('button', { name: m('companion.backToHome') })
    .click()
  await page.getByRole('button', { name: m('companion.askTitle') }).click()
  await expect(page.getByRole('dialog').getByRole('log')).toContainText(FAKE_REPLY.text)
  await page.reload()
  await page.getByRole('button', { name: m('companion.askTitle') }).click()
  await expect(page.getByRole('dialog').getByRole('log')).toContainText(FAKE_REPLY.text)
  expect(await messagesOf(away.id)).toHaveLength(before + 1)
})

test('the first meeting greets a new learner by nickname, keeps both answers, and skip closes it for good (E10-REQ-50 to 52)', async ({
  page,
}) => {
  const who = await newMember({ new: true, nickname: 'Lanh' })
  await signInAs(page, who)

  // The conversation opens over the home page by itself, with Mây's greeting and no fixed opening line. Focus is in the field.
  const dialog = page.getByRole('dialog')
  const log = dialog.getByRole('log')
  await expect(log).toContainText('Hi Lanh! What work do you do?')
  await expect(log).not.toContainText(m('companion.openingHome'))
  await expect(dialog.getByRole('textbox', { name: m('companion.message') })).toBeFocused()
  await shot(page, 'meeting-greeting')

  // The first answer is kept, and the second question follows it.
  const field = dialog.getByRole('textbox', { name: m('companion.message') })
  await field.fill('I work in logistics')
  await field.press('Enter')
  await expect(log).toContainText('What do you want to get better at?')
  await expect
    .poll(async () =>
      ((await service.from('companion_memories').select('body').eq('member_id', who.id)).data ?? []).map((r) => r.body),
    )
    .toEqual(['Works in logistics'])
  await expect(dialog.getByRole('button', { name: m('companion.skip') })).toBeVisible()

  // The second answer is kept, and Mây closes. The skip control goes; the return control stays.
  await field.fill('I want to give better feedback')
  await field.press('Enter')
  await expect(log).toContainText('I will keep that in mind')
  await expect
    .poll(
      async () => ((await service.from('companion_memories').select('body').eq('member_id', who.id)).data ?? []).length,
    )
    .toBe(2)
  await expect(dialog.getByRole('button', { name: m('companion.skip') })).toBeHidden()
  await shot(page, 'meeting-closing')
  await dialog.getByRole('button', { name: m('companion.backToHome') }).click()
  await expect(dialog).toBeHidden()

  // Never again by itself, and no new run.
  const runs = async () => ((await service.from('agent_runs').select('id').eq('member_id', who.id)).data ?? []).length
  const before = await runs()
  await page.reload()
  await expect(page.getByRole('button', { name: m('companion.askTitle') })).toBeVisible()
  await expect(page.getByRole('dialog')).toBeHidden()
  expect(await runs()).toBe(before)
})

test('skip at the greeting closes the meeting; a reload shows the home page; opened by hand, the conversation holds the greeting (E10-REQ-52, keyboard)', async ({
  page,
}) => {
  const who = await newMember({ new: true })
  await signInAs(page, who)
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('log')).toContainText('Hi Lan! What work do you do?')

  // Keyboard only: focus starts in the field, and skip is the control before it.
  const field = dialog.getByRole('textbox', { name: m('companion.message') })
  await expect(field).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(dialog.getByRole('button', { name: m('companion.skip') })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('button', { name: m('companion.askTitle') })).toBeFocused()

  await page.reload()
  await expect(page.getByRole('button', { name: m('companion.askTitle') })).toBeVisible()
  await expect(page.getByRole('dialog')).toBeHidden()

  await page.getByRole('button', { name: m('companion.askTitle') }).click()
  await expect(page.getByRole('dialog').getByRole('log')).toContainText('Hi Lan! What work do you do?')
  await expect(page.getByRole('dialog').getByRole('button', { name: m('companion.skip') })).toBeHidden()
  await expect.poll(async () => (await messagesOf(who.id)).map((x) => x.role)).toEqual(['assistant'])
})

test("Mây's reply renders as Markdown: bold and a list, no image, no sideways scroll; the learner's own words stay plain", async ({
  page,
}) => {
  const who = await newMember()
  const requested: string[] = []
  page.on('request', (r) => requested.push(r.url()))
  await signInAs(page, who)
  await page.goto('/lessons')
  await searchList(page, 'lessonList', 'Open and closed questions')
  await page.getByRole('link', { name: /Open and closed questions/ }).click()
  await playerReady(page)
  await page.getByRole('button', { name: new RegExp(m('companion.askTitle')) }).click()
  const card = page.getByRole('complementary', { name: m('companion.name') })
  await card.getByRole('button', { name: m('companion.openChat') }).click()
  const dialog = page.getByRole('dialog')
  const field = dialog.getByRole('textbox', { name: m('companion.message') })
  await field.fill('Say it with **markdown**')
  await field.press('Enter')
  const thread = dialog.getByRole('log')
  const reply = thread.locator('strong', { hasText: FAKE_MARKDOWN_REPLY.bold })
  await expect(reply).toBeVisible()
  await expect(thread.locator('li')).toHaveText(FAKE_MARKDOWN_REPLY.items)
  await expect(thread.locator('img')).toHaveCount(0)
  // The learner's text is shown as typed: its asterisks stay.
  await expect(thread).toContainText('Say it with **markdown**')
  // The long code span wraps inside the bubble.
  const bubble = thread.locator('.bg-tile', { has: page.locator('strong') })
  expect(await bubble.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await shot(page, 'real-conversation-markdown')

  // The card shows the same reply the same way.
  await dialog.getByRole('button', { name: m('companion.backToVideo') }).click()
  await expect(card.locator('strong', { hasText: FAKE_MARKDOWN_REPLY.bold })).toBeVisible()
  await expect(card.locator('li')).toHaveCount(2)
  await expect(card.locator('img[src*="tracker"]')).toHaveCount(0)
  expect(requested.filter((u) => u.includes('tracker.png'))).toEqual([])
})

test('on a slide, Mây offers to explain it and the message carries the slide (E11-REQ-6)', async ({ page }) => {
  const who = await newMember()
  await signInAs(page, who)
  await page.goto('/lessons')
  await searchList(page, 'lessonList', 'Phản hồi đồng nghiệp')
  await page.getByRole('link', { name: /Phản hồi đồng nghiệp/ }).click()
  await expect(page).toHaveURL(/\/lessons\/[0-9a-f-]{36}\/1$/)
  // The keys work once the page has hydrated, so the press is tried until the slide moves.
  await expect(async () => {
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('section[data-slide]')).toHaveAttribute('data-slide', 'points', { timeout: 1000 })
  }).toPass()

  await page.getByRole('button', { name: new RegExp(m('companion.askTitle')) }).click()
  const card = page.getByRole('complementary', { name: m('companion.name') })
  await card.getByRole('button', { name: m('companion.choiceExplain') }).click()
  await expect(card).toContainText(FAKE_REPLY.text)
  // After a choice the card offers the other one, and a way back to reading.
  await expect(card.getByRole('button', { name: m('companion.choiceKeepReading') })).toBeVisible()
  await expect(card.getByRole('button', { name: m('companion.choiceAnother') })).toBeVisible()

  const [stored] = await messagesOf(who.id)
  expect(stored).toMatchObject({ context: { step: 'slides', position: 2, choice: 'explain' } })
  const slidesId = (
    await service
      .from('lesson_activities')
      .select('id')
      .eq('kind', 'slides')
      .eq('lesson_id', /lessons\/([0-9a-f-]{36})/.exec(page.url())![1]!)
      .single()
  ).data!.id
  expect((stored!.context as { activity_id: string }).activity_id).toBe(slidesId)
})

test('a member shares what they know: two taps make two drafts, Mây interviews then writes one, and the screen shows both (E11-REQ-20, 22, 26)', async ({
  page,
}) => {
  const who = await newMember()
  await signInAs(page, who)
  await page.goto('/')
  const share = page.getByRole('button', { name: m('draft.share') })
  await share.click()
  await page.waitForURL(/\/lessons\/[0-9a-f-]{36}\/draft$/)
  const first = page.url()

  // A second tab: its own draft, so two drafts.
  const other = await page.context().newPage()
  await other.goto('/')
  await other.getByRole('button', { name: m('draft.share') }).click()
  await other.waitForURL(/\/lessons\/[0-9a-f-]{36}\/draft$/)
  expect(other.url()).not.toBe(first)
  await other.close()
  expect(((await service.from('lessons').select('id').eq('created_by', who.id)).data ?? []).length).toBe(2)

  // Phone: the conversation is in front, with Mây's fixed first line and no draft yet.
  const chat = page.getByRole('region', { name: m('draft.chat') })
  const lesson = page.getByRole('region', { name: m('draft.lesson') })
  await expect(chat).toBeVisible()
  await expect(lesson).toBeHidden()
  await expect(chat).toContainText(m('draft.opening'))
  const field = chat.getByRole('textbox', { name: m('companion.message') })
  await field.fill('I know a lot about feedback')
  await field.press('Enter')
  await expect(chat).toContainText(FAKE_DRAFT.ask)
  await field.fill('Please write the draft')
  await field.press('Enter')
  await expect(chat).toContainText(FAKE_DRAFT.reply)
  await expect(chat.getByRole('button', { name: m('companion.send') })).toBeVisible()

  // The draft shows after the run, behind the switch.
  await page.getByRole('button', { name: m('draft.lesson'), exact: true }).click()
  await expect(lesson).toBeVisible()
  await expect(chat).toBeHidden()
  await expect(lesson).toContainText(FAKE_DRAFT.title)
  await expect(lesson).toContainText(FAKE_DRAFT.slide)
  await expect(lesson).toContainText(FAKE_DRAFT.question)
  await expect(lesson.locator('[data-correct]')).toContainText(FAKE_DRAFT.correct)
  expect(await lesson.locator('[data-correct]').count()).toBe(1)

  // Wide: both side by side, and a reload keeps the conversation and the draft.
  await page.setViewportSize({ width: 1100, height: 900 })
  await page.reload()
  await expect(chat).toBeVisible()
  await expect(lesson).toBeVisible()
  await expect(chat).toContainText(FAKE_DRAFT.reply)
  await expect(lesson).toContainText(FAKE_DRAFT.title)

  // My lessons opens the same conversation.
  await page.goto('/profile')
  await page
    .getByRole('region', { name: m('myLessons.title') })
    .getByRole('link', { name: FAKE_DRAFT.title })
    .click()
  await page.waitForURL(first)
  await expect(page.getByRole('region', { name: m('draft.chat') })).toContainText(FAKE_DRAFT.reply)
})
