import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed } from '@/supabase/seed'
import { insert, service, update } from '@/tests/support/onda-db'
import { signInAs } from '@/tests/support/sign-in'

// The profile section where a learner reads and removes what Mây remembers. It runs on the copy of the app that has a model configured.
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

const SHOTS = process.env.ONDA_SCREENSHOTS ? 'docs/testing/screenshots/2026-12-22-may-memory' : null
const shot = (page: Page, name: string) =>
  SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }) : undefined

async function newMember() {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  await update('members', { id: created.data.user.id }, { display_name: 'Lan' })
  // A learner who has met Mây: the first meeting does not open on their home page.
  await service.from('agent_conversations').insert({ member_id: created.data.user.id, agent_key: 'may' })
  return { id: created.data.user.id, email, password }
}

const day = (back: number) => new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10)
// Three memories and two journal days, with fresh text each run.
async function remembering(memberId: string) {
  const tag = crypto.randomUUID().slice(0, 8)
  const memories = [`Oldest ${tag}`, `Middle ${tag}`, `Newest ${tag}`]
  for (const [i, body] of memories.entries())
    await insert('companion_memories', {
      member_id: memberId,
      body,
      created_at: new Date(Date.now() - (3 - i) * 60_000).toISOString(),
    })
  const journal = [1, 4].map((back) => ({
    day: day(back),
    title: `Day ${back} ${tag}`,
    body: `About day ${back} ${tag}`,
  }))
  for (const j of journal) await insert('companion_journal_entries', { member_id: memberId, read_through_seq: 1, ...j })
  return { memories, journal, tag }
}

const liveOf = async (table: string, memberId: string) =>
  ((await service.from(table).select('body').eq('member_id', memberId).eq('is_deleted', false)).data ?? []).length

for (const [name, width] of [
  ['phone', 390],
  ['wide', 1100],
] as const) {
  test(`a learner reads what Mây remembers, removes one by keyboard, and removes all after a cancel (E10-REQ-30 to 33, ${name})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    const who = await newMember()
    const { memories, journal } = await remembering(who.id)
    await signInAs(page, who)
    await page.goto('/profile')

    const section = page.getByRole('region', { name: m('mayMemory.title') })
    await expect(section).toBeVisible()
    await expect(section.getByText(m('mayMemory.private'))).toBeVisible()
    // Memories newest first, then the days newest first, each with its title.
    const rows = section.getByRole('listitem')
    await expect(rows).toHaveCount(5)
    await expect(rows.nth(0)).toContainText(memories[2]!)
    await expect(rows.nth(1)).toContainText(memories[1]!)
    await expect(rows.nth(2)).toContainText(memories[0]!)
    await expect(rows.nth(3)).toContainText(journal[0]!.title)
    await expect(rows.nth(3)).toContainText(journal[0]!.body)
    await expect(rows.nth(4)).toContainText(journal[1]!.title)
    // Every control is named: one remove per row and one remove all.
    await expect(section.getByRole('button', { name: m('mayMemory.remove'), exact: true })).toHaveCount(5)
    await expect(section.getByRole('button', { name: m('mayMemory.removeAll'), exact: true })).toBeVisible()
    await shot(page, `section-${name}`)

    // Keyboard: remove the first row, and focus lands on the next row's control.
    const removeOf = (row: ReturnType<typeof rows.nth>) =>
      row.getByRole('button', { name: m('mayMemory.remove'), exact: true })
    await removeOf(rows.nth(0)).focus()
    await page.keyboard.press('Enter')
    await expect(section.getByText(memories[2]!)).toBeHidden()
    await expect(rows).toHaveCount(4)
    await expect(removeOf(rows.nth(0))).toBeFocused()
    await expect(rows.nth(0)).toContainText(memories[1]!)
    // The row leaves at once; the write follows.
    await expect
      .poll(
        async () =>
          (
            await service
              .from('companion_memories')
              .select('is_deleted, deleted_by')
              .eq('member_id', who.id)
              .eq('body', memories[2]!)
              .single()
          ).data,
      )
      .toMatchObject({ is_deleted: true, deleted_by: who.id })
    await page.reload()
    await expect(rows).toHaveCount(4)
    await expect(section.getByText(memories[2]!)).toBeHidden()

    // Cancel changes nothing.
    const opener = section.getByRole('button', { name: m('mayMemory.removeAll'), exact: true })
    await opener.click()
    const dialog = page.getByRole('dialog', { name: m('mayMemory.confirmTitle') })
    await expect(dialog.getByRole('button', { name: m('mayMemory.keep') })).toBeFocused()
    await shot(page, `confirm-${name}`)
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(opener).toBeFocused()
    await opener.click()
    await dialog.getByRole('button', { name: m('mayMemory.keep') }).click()
    await expect(dialog).toBeHidden()
    await expect(opener).toBeFocused()
    await expect(rows).toHaveCount(4)
    expect([await liveOf('companion_memories', who.id), await liveOf('companion_journal_entries', who.id)]).toEqual([
      2, 2,
    ])

    // Confirm removes everything, the one empty line shows, and focus moves to the section.
    await section.getByRole('button', { name: m('mayMemory.removeAll'), exact: true }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: m('mayMemory.removeAll'), exact: true })
      .click()
    await expect(section.getByText(m('mayMemory.empty'))).toBeVisible()
    await expect(section.getByRole('listitem')).toHaveCount(0)
    await expect(section.getByRole('button')).toHaveCount(0)
    await expect(section.getByRole('heading', { name: m('mayMemory.title') })).toBeFocused()
    await shot(page, `empty-${name}`)
    await expect
      .poll(async () => [await liveOf('companion_memories', who.id), await liveOf('companion_journal_entries', who.id)])
      .toEqual([0, 0])
    await page.reload()
    await expect(section.getByText(m('mayMemory.empty'))).toBeVisible()
  })
}

test('a learner removes a journal entry and the last row moves focus to the section heading (E10-REQ-31)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const who = await newMember()
  const title = `Only day ${crypto.randomUUID().slice(0, 8)}`
  await insert('companion_journal_entries', {
    member_id: who.id,
    day: day(1),
    title,
    body: 'One entry.',
    read_through_seq: 1,
  })
  await signInAs(page, who)
  await page.goto('/profile')
  const section = page.getByRole('region', { name: m('mayMemory.title') })
  await section.getByRole('button', { name: m('mayMemory.remove'), exact: true }).click()
  await expect(section.getByText(title)).toBeHidden()
  await expect(section.getByText(m('mayMemory.empty'))).toBeVisible()
  await expect(section.getByRole('heading', { name: m('mayMemory.title') })).toBeFocused()
  await expect
    .poll(
      async () =>
        (await service.from('companion_journal_entries').select('is_deleted').eq('member_id', who.id).single()).data,
    )
    .toMatchObject({ is_deleted: true })
})

test('a learner with nothing remembered reads the one line and has no remove all (E10-REQ-33)', async ({ page }) => {
  const who = await newMember()
  await signInAs(page, who)
  await page.goto('/profile')
  const section = page.getByRole('region', { name: m('mayMemory.title') })
  await expect(section.getByText(m('mayMemory.empty'))).toBeVisible()
  await expect(section.getByRole('button')).toHaveCount(0)
})
