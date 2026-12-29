import { expect, test } from '@playwright/test'
import { insert, lessonTree, newCaller, publish, service, stored, update } from '@/tests/support/onda-db'
import { signInAs } from '@/tests/support/sign-in'
import { treasureIds, treasureThumb } from '@/features/ocean/services/treasures'
import en from '@/messages/en.json' with { type: 'json' }
import vi from '@/messages/vi.json' with { type: 'json' }

for (const locale of ['en', 'vi'] as const) {
  const m = locale === 'en' ? en : vi
  test(`finish, delay opening, then find the same treasure after sign-in (${locale})`, async ({ page }) => {
    const member = { email: `e2e-${crypto.randomUUID()}@example.test`, password: crypto.randomUUID() }
    const created = await service.auth.admin.createUser({ ...member, email_confirm: true })
    if (created.error) throw created.error
    const id = created.data.user.id
    await update('members', { id }, { display_name: 'Lan', locale })
    const tree = await lessonTree()
    await publish(tree.lessonId, (await newCaller({ is_admin: true })).id)
    const title = 'Voyage ' + crypto.randomUUID().slice(0, 6)
    const course = await insert('courses', {
      title,
      status: 'published',
      audience: 'everyone',
      has_final_quiz: locale === 'en',
    })
    const lecture = await insert('lectures', { course_id: course.id, title: 'Island', position: 1 })
    await insert('lecture_lessons', {
      lecture_id: lecture.id,
      course_id: course.id,
      lesson_id: tree.lessonId,
      position: 1,
    })
    await insert('activity_progress', { member_id: id, lesson_id: tree.lessonId, activity_id: tree.videoId })
    await signInAs(page, member)
    await page.goto(`/lessons/${tree.lessonId}/2`)
    await page.getByRole('group', { name: m.quiz.choices }).getByRole('button', { name: /B$/ }).click()
    await page.getByRole('button', { name: m.quiz.check, exact: true }).click()
    await page.getByRole('link', { name: m.quiz.continue }).click()
    // A course with a quiz offers the chest beside it. Without one, the chest is the next step.
    const offer = page.getByRole('link', { name: m.courseTreasure.offer.replace('{title}', title) })
    const openLink = page.getByRole('link', { name: m.courseTreasure.open, exact: true })
    await expect(locale === 'en' ? offer : openLink).toBeVisible()
    const key = { member_id: id, course_id: course.id }
    const row = await stored('course_treasures', key)
    expect(row?.opened_at).toBeNull()
    await page.getByRole('link', { name: `${m.courseMap.mapLabel}: ${title}` }).click()
    await expect(page).toHaveURL(new RegExp(`/courses/${course.id}`))
    await expect(page.getByRole('link', { name: m.courseMap.quiz })).toHaveCount(locale === 'en' ? 1 : 0)
    await expect(openLink).toBeVisible()
    await page.goto('/')
    expect((await stored('course_treasures', key))?.opened_at).toBeNull()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await offer.click()
    const item = treasureIds[Number(row!.item) - 1]!
    await expect(page.getByRole('heading', { name: m.treasureNames[item] })).toBeVisible()
    expect((await stored('course_treasures', key))?.opened_at).toBeTruthy()
    // Back and Forward read the opened chest, not the page as it was before.
    await page.goBack()
    await expect(page.locator(`[data-treasure="${item}"]`)).toHaveCount(1)
    await expect(offer).toHaveCount(0)
    await page.goForward()
    await expect(page.locator('[data-phase="saved"]')).toBeVisible()
    await page.getByRole('link', { name: m.courseTreasure.view }).click()
    const discovery = page.getByRole('link', { name: new RegExp(m.treasureNames[item]) })
    await expect(discovery.locator('img')).toHaveAttribute('src', treasureThumb(item))
    await discovery.click()
    const earned = page.getByText(m.courseTreasure.earned.replace('{date}', ''))
    const line = await earned.innerText()
    await page.context().clearCookies()
    await signInAs(page, member)
    // The same find lies on the reef of the home page and of My Ocean.
    for (const path of ['/', '/ocean']) {
      await page.goto(path)
      await expect(page.locator(`[data-treasure="${item}"]`)).toHaveCount(1)
      await expect(offer).toHaveCount(0)
    }
    await discovery.click()
    await expect(page.getByRole('heading', { name: m.treasureNames[item] })).toBeVisible()
    await expect(earned).toHaveText(line)
  })
}
