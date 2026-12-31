import { expect, test } from '@playwright/test'
import postgres from 'postgres'
import { treasureIds, treasureThumb } from '@/features/ocean/services/treasures'
import en from '@/messages/en.json' with { type: 'json' }
import { newCaller, service, update } from '@/tests/support/onda-db'
import { signInAs } from '@/tests/support/sign-in'
import { localStack } from '@/tests/support/stack'

test.use({ locale: 'en', extraHTTPHeaders: { 'Accept-Language': 'en' } })

// Two opened treasures. Only the database itself may write them.
async function giveTreasures(memberId: string) {
  const sql = postgres(localStack().dbUrl, { max: 1 })
  try {
    await sql`
      with c as (
        insert into public.courses (title) select 'Sea' from generate_series(1, 2) returning id
      ), n as (select id, row_number() over () as n from c)
      insert into public.course_treasures (member_id, course_id, cycle, item, opened_at)
      select ${memberId}, id, 1, n, now() from n`
  } finally {
    await sql.end()
  }
}

test('People shows a member by nickname with treasures, opens their ocean and leads back (E06-REQ-14, 15)', async ({
  page,
}) => {
  const nickname = `Nick ${crypto.randomUUID().slice(0, 8)}`
  const other = await newCaller({ display_name: 'Minh', nickname })
  await giveTreasures(other.id)
  const viewer = { email: `e2e-${crypto.randomUUID()}@example.test`, password: crypto.randomUUID() }
  const created = await service.auth.admin.createUser({ ...viewer, email_confirm: true })
  if (created.error) throw created.error
  const viewerId = created.data.user.id
  await update('members', { id: viewerId }, { display_name: 'Lan' })
  await signInAs(page, viewer)

  // Nothing is due, and Home links to Review all the same (E06-REQ-14.5).
  await expect(page.getByRole('link', { name: en.review.tag, exact: true })).toHaveAttribute('href', '/review')

  const bar = page.getByRole('navigation', { name: en.nav.label })
  await bar.getByRole('link', { name: en.nav.members, exact: true }).click()
  await expect(page).toHaveURL(/\/members$/)
  await expect(page.locator(`main a[href="/ocean"]`)).toHaveCount(1)
  await expect(page.locator(`main a[href="/members/${viewerId}"]`)).toHaveCount(0)

  const row = page.getByRole('link', { name: new RegExp(nickname) })
  for (const item of treasureIds.slice(0, 2))
    await expect(row.locator(`img[src="${treasureThumb(item)}"]`)).toHaveCount(1)
  await row.click()

  await expect(page).toHaveURL(new RegExp(`/members/${other.id}$`))
  await expect(
    page.getByRole('heading', { level: 1, name: en.members.ocean.replace('{name}', nickname) }),
  ).toBeVisible()
  for (const item of treasureIds.slice(0, 2)) await expect(page.locator(`[data-treasure="${item}"]`)).toHaveCount(1)
  // No stars and no streak on another member's reef (E06-REQ-16.1).
  await expect(page.locator('[data-chip]')).toHaveCount(0)

  await page.getByRole('main').getByRole('link', { name: en.members.title }).click()
  await expect(page).toHaveURL(/\/members$/)
})
