import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed } from '@/supabase/seed'
import { insert, lessonTree, service, update } from '@/tests/support/onda-db'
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

// A fresh member who is not added to any course.
async function newMember() {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  await update('members', { id: created.data.user.id }, { display_name: 'Lan' })
  return { email, password }
}

// An invited, published course with one published lesson, and the id of each.
async function invitedCourse() {
  const admin = await service.from('members').select('id').eq('is_admin', true).limit(1).single()
  const t = await lessonTree({ publishedBy: admin.data!.id as string })
  await update('lessons', { id: t.lessonId }, { title: 'Invited only lesson' })
  const courseId = (await insert('courses', { title: 'Invited only course', audience: 'invited', status: 'published' }))
    .id as string
  const lectureId = (await insert('lectures', { course_id: courseId, title: 'Lecture', position: 1 })).id as string
  await insert('lecture_lessons', { lecture_id: lectureId, course_id: courseId, lesson_id: t.lessonId, position: 1 })
  return { courseId, lessonId: t.lessonId }
}

test('a member who is not invited finds the course not available (E13-REQ-06)', async ({ page }) => {
  const { courseId } = await invitedCourse()
  await signInAs(page, await newMember())
  await page.goto(`/courses/${courseId}`)
  await expect(page.getByRole('heading', { level: 1, name: m('courseMap.notFoundTitle') })).toBeVisible()
  await expect(page.getByText('Invited only course')).toHaveCount(0)
})

test('the link of a lesson of that course shows the no-longer-available state (E13-REQ-11)', async ({ page }) => {
  const { lessonId } = await invitedCourse()
  await signInAs(page, await newMember())
  await page.goto(`/lessons/${lessonId}/1`)
  await expect(page.getByRole('heading', { name: m('accessLost.title') })).toBeVisible()
  await expect(page.getByText('Invited only lesson')).toHaveCount(0)
})
