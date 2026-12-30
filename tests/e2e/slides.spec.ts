import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { service, update } from '@/tests/support/onda-db'
import { signInAs } from '@/tests/support/sign-in'
import { searchList } from '@/tests/support/search-list'

type Messages = Record<string, Record<string, string>>
const en = JSON.parse(readFileSync('messages/en.json', 'utf8')) as Messages
const m = (key: string) => {
  const [group, name] = key.split('.')
  return en[group!]![name!]!
}

test.use({ locale: 'en', extraHTTPHeaders: { 'Accept-Language': 'en' }, viewport: { width: 390, height: 844 } })
// It reads the sample lesson that `pnpm db:reset` seeds, and makes its own members. It never seeds: a seed resets the
// accounts the other files sign in as, so one more seeding in parallel could fail their sign-in.

const SAMPLE = 'Phản hồi đồng nghiệp'
// The six layouts of the sample lesson, in order.
const LAYOUTS = ['title', 'points', 'quote', 'comparison', 'steps', 'image']

async function newMember() {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  await update('members', { id: created.data.user.id }, { display_name: 'Lan' })
  return { id: created.data.user.id, email, password }
}

const slide = (page: Page) => page.locator('section[data-slide]')
const place = (page: Page) => page.getByRole('status').filter({ hasText: /\d/ })
// "n of 6": the value is asserted, not the sentence around it.
const expectAt = async (page: Page, n: number) => {
  await expect(slide(page)).toHaveAttribute('data-slide', LAYOUTS[n - 1]!)
  await expect(place(page)).toHaveText(new RegExp(`^${n}\\D+${LAYOUTS.length}$`))
}
const noSidewaysScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(
    true,
  )
const swipe = async (page: Page, from: number, to: number) => {
  const target = slide(page)
  await target.dispatchEvent('pointerdown', { pointerType: 'touch', clientX: from, clientY: 300, bubbles: true })
  await target.dispatchEvent('pointerup', { pointerType: 'touch', clientX: to, clientY: 305, bubbles: true })
}

test('a learner reads the slides by control, swipe and keys, finishes them once and resumes at the quiz (E11-REQ-2, 4)', async ({
  page,
}) => {
  const who = await newMember()
  await signInAs(page, who)
  await page.goto('/lessons')
  await searchList(page, 'lessonList', SAMPLE)
  await page.getByRole('link', { name: new RegExp(SAMPLE) }).click()
  await expect(page).toHaveURL(/\/lessons\/[0-9a-f-]{36}\/1$/)
  const lessonId = /lessons\/([0-9a-f-]{36})\/1/.exec(page.url())![1]!
  const slidesId = (
    await service.from('lesson_activities').select('id').eq('lesson_id', lessonId).eq('kind', 'slides').single()
  ).data!.id as string
  const progress = async () =>
    (
      (await service.from('activity_progress').select('id').eq('member_id', who.id).eq('activity_id', slidesId)).data ??
      []
    ).length

  // Each slide is a named region, and the place is announced.
  await expectAt(page, 1)
  await expect(page.getByRole('region', { name: /1\D+6/ })).toBeVisible()
  await expect(page.getByRole('button', { name: m('lesson.slideBack') })).toBeDisabled()

  // The control works once the page has hydrated, so it is tried until the place moves.
  await expect(async () => {
    await page.getByRole('button', { name: new RegExp(m('lesson.slideNext')) }).click()
    await expectAt(page, 2)
  }).toPass()
  await page.keyboard.press('ArrowRight')
  await expectAt(page, 3)
  await swipe(page, 300, 100)
  await expectAt(page, 4)
  await swipe(page, 100, 300)
  await expectAt(page, 3)
  await page.getByRole('button', { name: m('lesson.slideBack') }).click()
  await expectAt(page, 2)

  // No step past the first slide.
  await page.keyboard.press('ArrowLeft')
  await expectAt(page, 1)
  await page.keyboard.press('ArrowLeft')
  await expectAt(page, 1)
  await expect(page.getByRole('button', { name: m('lesson.slideBack') })).toBeDisabled()

  // Every layout fits the phone.
  for (const n of [2, 3, 4, 5, 6]) {
    await page.keyboard.press('ArrowRight')
    await expectAt(page, n)
    await noSidewaysScroll(page)
  }

  // The last slide completes the activity once, and offers the next one. No step past it.
  await expect.poll(progress).toBe(1)
  await expect(page.getByRole('link', { name: new RegExp(m('lesson.slideContinue')) })).toHaveAttribute('href', /\/2$/)
  await page.keyboard.press('ArrowRight')
  await expectAt(page, 6)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowRight')
  await expectAt(page, 6)

  // The picture of the last slide loads from a signed link, with its description as alternative text (E11-REQ-60).
  const picture = slide(page).getByRole('img')
  await expect(picture).toHaveAttribute('alt', /\S/)
  await expect(picture).toHaveAttribute('src', /\/storage\/v1\/object\/sign\/slide-images\/.+token=/)
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true)
  await expect.poll(progress).toBe(1)
  await page.reload()
  await expect.poll(progress).toBe(1)

  // A learner who returns resumes after the slides: at the quiz.
  await page.goto(`/lessons/${lessonId}`)
  await expect(page).toHaveURL(/\/2\?draw=[0-9a-f-]{36}$/)
  await expect(
    page.getByRole('heading', { level: 1, name: /Câu nào nói về việc đã xảy ra|Nên nói phản hồi vào lúc nào/ }),
  ).toBeVisible()
})

test('a wide screen keeps a readable column for a slide (E11-REQ-2)', async ({ page }) => {
  const who = await newMember()
  await signInAs(page, who)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/lessons')
  await searchList(page, 'lessonList', SAMPLE)
  await page.getByRole('link', { name: new RegExp(SAMPLE) }).click()
  await expectAt(page, 1)
  await noSidewaysScroll(page)
  const box = await slide(page).boundingBox()
  expect(box!.width).toBeLessThanOrEqual(700)
})
