import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed } from '@/supabase/seed'
import { FAKE_LONG_REPLY, FAKE_REPLY } from '@/tests/support/fake-model'
import { service, update } from '@/tests/support/onda-db'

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

// The test player (NEXT_PUBLIC_ONDA_E2E) exposes the events a real player reports.
const playerReady = async (page: Page) => {
  await page.waitForFunction(() => Reflect.get(window, '__ondaPlayer') !== undefined)
  await page.evaluate(() => Reflect.get(window, '__ondaPlayer').ready())
}

// The conversation as written: a skill load and a tool result are steps of a run, not part of what the learner reads.
const messagesOf = async (memberId: string) =>
  ((await service.from('agent_messages').select('role, content, context').eq('member_id', memberId).order('seq')).data ?? []).filter((x) => x.role === 'user' || (x.content as { type: string }[]).some((part) => part.type === 'text'))
const latestRun = async (memberId: string) => (await service.from('agent_runs').select('status').eq('member_id', memberId).order('created_at', { ascending: false }).limit(1)).data?.[0]

test('a learner asks Mây on a video, reads the reply as it is written, stops one, and finds the conversation after a reload (E04-REQ-25, 26)', async ({ page }) => {
  const who = await newMember()
  await signIn(page, who)
  await page.goto('/lessons')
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
  expect(stored[0]).toMatchObject({ content: [{ type: 'text', text: 'Explain this part.' }], context: { step: 'video', choice: 'explain' } })
  expect(stored[2]).toMatchObject({ content: [{ type: 'text', text: 'Tell me more, slowly' }], context: { step: 'video' } })

  // A reload restores the same conversation, with no other run started.
  await page.reload()
  await page.getByRole('button', { name: new RegExp(m('companion.askTitle')) }).click()
  await page.getByRole('complementary', { name: m('companion.name') }).getByRole('button', { name: m('companion.openChat') }).click()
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
  await expect(page).toHaveURL(/\/lessons\/[0-9a-f-]{36}\/2$/)
  await page.getByRole('button', { name: new RegExp(m('companion.askTitle')) }).click()
  const quizCard = page.getByRole('complementary', { name: m('companion.name') })
  await expect(quizCard.locator('[data-choice]').first()).toContainText('1/2')
  await quizCard.locator('[data-choice]').first().click()
  await expect(quizCard).toContainText(FAKE_REPLY.text)
  await expect(quizCard.locator('[data-choice]').first()).toContainText('2/2')
  await page.reload()
  await page.getByRole('button', { name: new RegExp(m('companion.askTitle')) }).click()
  await expect(page.getByRole('complementary', { name: m('companion.name') }).locator('[data-choice]').first()).toContainText('2/2')

  // On the home page, Mây is a control that opens a conversation with no lesson. A reload keeps it, and closing returns focus to the control.
  await page.goto('/')
  const control = page.getByRole('button', { name: m('companion.askTitle') })
  await control.click()
  const home = page.getByRole('dialog')
  await expect(home).toContainText(m('companion.stepHome'))
  await expect(home.getByRole('log')).toContainText(m('companion.openingHome'))
  await home.getByRole('button', { name: m('companion.suggestHomeA') }).click()
  await expect(home.getByRole('log')).toContainText(FAKE_REPLY.text)
  await shot(page, 'real-home-conversation')
  const sent = (await messagesOf(who.id)).slice(6)
  expect(sent.map((x) => x.role)).toEqual(['user', 'assistant'])
  expect(sent[0]).toMatchObject({ context: { step: 'home' } })
  await page.reload()
  await page.getByRole('button', { name: m('companion.askTitle') }).click()
  const again2 = page.getByRole('dialog').getByRole('log')
  await expect(again2).toContainText(m('companion.suggestHomeA'))
  await expect(again2).toContainText(FAKE_REPLY.text)
  expect(await messagesOf(who.id)).toHaveLength(8)
  await page.getByRole('dialog').getByRole('button', { name: m('companion.backToHome') }).click()
  await expect(page.getByRole('button', { name: m('companion.askTitle') })).toBeFocused()
})
