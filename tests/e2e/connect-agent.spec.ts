import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed, seedAccounts } from '@/supabase/seed'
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

// The tool's side of the pairing, over the public API.
async function post(request: APIRequestContext, path: string, data: object) {
  const response = await request.post(`/api/v1/${path}`, { data })
  expect(response.ok()).toBe(true)
  return (await response.json()).data
}

// The field drops the dash once the page has hydrated, so the code is entered until the field holds its letters only.
async function fillCode(page: Page, code: string, how: 'type' | 'paste') {
  const field = page.getByRole('textbox', { name: m('pair.code') })
  await expect(async () => {
    await field.fill('')
    if (how === 'type') await field.pressSequentially(code)
    else {
      await field.evaluate((input, text) => {
        const clipboardData = new DataTransfer()
        clipboardData.setData('text/plain', text)
        input.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }))
      }, code)
    }
    await expect(field).toHaveValue(code.replace('-', ''), { timeout: 1000 })
  }).toPass()
}

async function enterCode(page: Page, code: string, how: 'type' | 'paste') {
  await fillCode(page, code, how)
  await sendCode(page, code)
}

async function sendCode(page: Page, code: string) {
  await expect(page.getByRole('textbox', { name: m('pair.code') })).toHaveValue(code.replace('-', ''))
  await page.getByRole('button', { name: m('pair.submit') }).click()
  await expect(page.getByRole('heading', { level: 1, name: m('pair.noticeTitle') })).toBeVisible()
  await expect(page.getByText(seedAccounts.member.displayName)).toBeVisible()
}

test('a member connects an agent from the profile, and declines a second one', async ({ page, request }) => {
  await signInAs(page, seedAccounts.member)
  const device = 'Lan-MacBook (macOS)'
  const deviceLine = m('pair.noticeDevice').split('<b>')[0]!
  const first = await post(request, 'pairings', { device })
  await page.goto('/profile')
  await page.getByRole('link', { name: m('pair.title') }).click()
  await enterCode(page, first.code.toLowerCase(), 'type')
  await expect(page.getByText(device)).toBeVisible()
  await page.getByRole('button', { name: m('pair.connect') }).click()
  await expect(page.getByRole('heading', { level: 1, name: m('pair.connectedTitle') })).toBeVisible()
  await expect(page.getByText(m('pair.connectedDevice').replace('{device}', device))).toBeVisible()

  const collected = await post(request, 'pairings/collect', { secret: first.secret })
  expect(collected.status).toBe('connected')
  const session = await request.get('/api/v1/session', {
    headers: { Authorization: `Bearer ${collected.session.accessToken}` },
  })
  expect((await session.json()).data.member.name).toBe(seedAccounts.member.displayName)

  const second = await post(request, 'pairings', {})
  await page.goto(second.path)
  await enterCode(page, second.code, 'paste')
  await expect(page.getByText(deviceLine)).toHaveCount(0)
  await page.getByRole('button', { name: m('pair.decline') }).click()
  await expect(page.getByRole('heading', { level: 1, name: m('pair.declinedTitle') })).toBeVisible()
  expect((await post(request, 'pairings/collect', { secret: second.secret })).status).toBe('declined')
})

test('a lost connection says so instead of waiting', async ({ page, request }) => {
  await signInAs(page, seedAccounts.member)
  const { code, path } = await post(request, 'pairings', {})
  await page.goto(path)
  // A Server Action posts to the page's own address.
  const drop = () =>
    page.route('**/pair', (route) => (route.request().method() === 'POST' ? route.abort() : route.fallback()))
  const outage = page.getByText(m('unavailable.body'))

  await drop()
  await fillCode(page, code, 'type')
  await page.getByRole('button', { name: m('pair.submit') }).click()
  await expect(outage).toBeVisible()

  await page.unroute('**/pair')
  // The field kept the code, so the member only sends it again.
  await sendCode(page, code)
  await drop()
  await page.getByRole('button', { name: m('pair.connect') }).click()
  await expect(outage).toBeVisible()
  await expect(page.getByRole('button', { name: m('pair.connect') })).toBeEnabled()
})
