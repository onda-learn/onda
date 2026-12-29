import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { insert, lessonTree, newCaller, publish, service, update } from '@/tests/support/onda-db'
import { signInAs } from '@/tests/support/sign-in'

type Messages = Record<string, Record<string, string>>
const en = JSON.parse(readFileSync('messages/en.json', 'utf8')) as Messages
const m = (key: string) => {
  const [group, name] = key.split('.')
  return en[group!]![name!]!
}

test.use({ locale: 'en', extraHTTPHeaders: { 'Accept-Language': 'en' } })

// A published course of two one-question lessons, and a fresh member with only the last question left to answer.
async function setUp() {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  const id = created.data.user.id
  await update('members', { id }, { display_name: 'Lan' })

  const publisher = (await newCaller({ is_admin: true })).id
  const courseId = (await insert('courses', { title: 'Quiz course', status: 'published', audience: 'everyone' }))
    .id as string
  const lectureId = (await insert('lectures', { course_id: courseId, title: 'Lecture', position: 1 })).id as string
  const questions: { id: string; prompt: string }[] = []
  let lastLesson = ''
  for (const position of [1, 2]) {
    const tree = await lessonTree()
    const prompt = `Question of lesson ${position}`
    const { data } = await service.from('quiz_questions').select('content').eq('id', tree.questionId).single()
    await update('quiz_questions', { id: tree.questionId }, { content: { ...data!.content, prompt } })
    await publish(tree.lessonId, publisher)
    await insert('lecture_lessons', {
      lecture_id: lectureId,
      course_id: courseId,
      lesson_id: tree.lessonId,
      position,
    })
    lastLesson = `/lessons/${tree.lessonId}`
    for (const activityId of position === 1 ? [tree.videoId, tree.quizId] : [tree.videoId])
      await insert('activity_progress', { member_id: id, activity_id: activityId, lesson_id: tree.lessonId })
    questions.push({ id: tree.questionId, prompt })
  }
  return { member: { id, email, password }, map: `/courses/${courseId}`, lastLesson, questions }
}

const quizLink = (page: Page) => page.getByRole('link', { name: m('courseMap.quiz') })
const question = (page: Page, prompt: string) => page.getByRole('heading', { level: 1, name: prompt })

// Choice `A` of a `lessonTree` question is the correct one. It is found by its text, because choices are shuffled.
async function answer(page: Page) {
  await page
    .getByRole('group', { name: m('quiz.choices') })
    .getByRole('button', { name: /A$/ })
    .click()
  await page.getByRole('button', { name: m('quiz.check'), exact: true }).click()
  await page.getByRole('link', { name: m('quiz.continue') }).click()
}

test('a member finishes a course, takes its quiz from the summary, keeps the question on reload and returns to the map', async ({
  page,
}) => {
  const { member, map, lastLesson, questions } = await setUp()
  await signInAs(page, member)
  await page.goto(lastLesson)
  await expect(question(page, questions[1]!.prompt)).toBeVisible()
  await answer(page)

  // The last lesson of the course: the summary names the course and leads to its quiz.
  await expect(page).toHaveURL(new RegExp(`${lastLesson}/summary$`))
  await expect(page.getByRole('heading', { level: 1, name: 'Quiz course' })).toBeVisible()
  await expect(quizLink(page)).toHaveAttribute('href', `${map}/quiz`)
  await quizLink(page).click()

  await expect(question(page, questions[0]!.prompt)).toBeVisible()
  await answer(page)

  await expect(question(page, questions[1]!.prompt)).toBeVisible()
  const url = page.url()
  await page.reload()
  await expect(question(page, questions[1]!.prompt)).toBeVisible()
  expect(page.url()).toBe(url)
  await answer(page)

  await expect(page.getByRole('heading', { level: 1, name: m('courseQuiz.doneTitle') })).toBeVisible()
  const attempts = await service.from('question_attempts').select('question_id').eq('member_id', member.id)
  // The last question was answered in its lesson and again in the quiz.
  expect(attempts.data!.map((a) => a.question_id).sort()).toEqual([...questions, questions[1]!].map((q) => q.id).sort())

  // Finishing the course earned a chest, and it takes the lead.
  await expect(page.getByRole('link', { name: m('courseTreasure.open') })).toHaveAttribute(
    'href',
    /^\/ocean\/treasures\/[0-9a-f-]{36}$/,
  )

  // The header exit carries the same name; the last one is the screen's own way to the map.
  await page
    .getByRole('link', { name: m('courseQuiz.toMap') })
    .last()
    .click()
  await expect(page).toHaveURL(new RegExp(`${map}$`))
  await expect(quizLink(page)).toBeVisible()
})
