import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed } from '@/supabase/seed'
import {
  draftLesson,
  insert,
  makeReviewItemsDue,
  newFlashcard,
  publish,
  service,
  update,
  videoContent,
} from '@/tests/support/onda-db'
import { signInAs } from '@/tests/support/sign-in'

type Messages = Record<string, Record<string, string>>
const en = JSON.parse(readFileSync('messages/en.json', 'utf8')) as Messages
const m = (key: string) => {
  const [group, name] = key.split('.')
  return en[group!]![name!]!
}

test.use({ locale: 'en', extraHTTPHeaders: { 'Accept-Language': 'en' }, reducedMotion: 'reduce' })
test.beforeAll(async () => {
  await seed()
})

// A published lesson with a Video, a Quiz of two questions and one flashcard. Each question has one right choice, "Right", and one wrong, "Wrong".
async function newLesson() {
  const admin = (await service.from('members').select('id').eq('is_admin', true).limit(1).single()).data!.id as string
  const lessonId = await draftLesson()
  const videoId = (
    await insert('lesson_activities', { lesson_id: lessonId, kind: 'video', position: 1, content: videoContent })
  ).id as string
  const quizId = (await insert('lesson_activities', { lesson_id: lessonId, kind: 'quiz', position: 2 })).id as string
  const prompts: string[] = []
  const questionIds: string[] = []
  for (const position of [1, 2]) {
    const [right, wrong] = [crypto.randomUUID(), crypto.randomUUID()]
    const prompt = `Question ${position} ${crypto.randomUUID().slice(0, 8)}`
    prompts.push(prompt)
    const id = (
      await insert('quiz_questions', {
        activity_id: quizId,
        lesson_id: lessonId,
        kind: 'single_choice',
        position,
        content: {
          prompt,
          choices: [
            { id: right, text: 'Right' },
            { id: wrong, text: 'Wrong' },
          ],
        },
      })
    ).id as string
    questionIds.push(id)
    await insert('quiz_question_keys', {
      question_id: id,
      lesson_id: lessonId,
      key: { correct_choice_id: right, explanations: { [right]: 'Yes', [wrong]: 'No' } },
    })
  }
  const cardId = await newFlashcard(lessonId, 1, { front: `Front ${crypto.randomUUID().slice(0, 8)}` })
  await publish(lessonId, admin)
  return { lessonId, activities: [videoId, quizId], prompts, questionIds, cardId }
}

async function newMember() {
  const email = `e2e-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  await update('members', { id: created.data.user.id }, { display_name: 'Lan' })
  return { id: created.data.user.id, email, password }
}

// The star total on the reef chip.
const stars = async (page: Page) =>
  Number((await page.locator('[data-chip="stars"] [aria-hidden]').first().textContent())!.trim())

const invite = (page: Page) => page.getByRole('region', { name: m('dailyReview.inviteTitle') })

// E09-REQ-20..24
test('a learner does the daily review: one wrong, one right and rated, one flashcard turned and rated', async ({
  page,
}) => {
  const who = await newMember()
  const lesson = await newLesson()
  // The lesson is finished today: its items return tomorrow.
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString()
  // Only an answered question is reviewed.
  for (const questionId of lesson.questionIds)
    await insert('question_attempts', {
      id: crypto.randomUUID(),
      member_id: who.id,
      question_id: questionId,
      lesson_id: lesson.lessonId,
      response: { choice_id: crypto.randomUUID() },
      is_correct: true,
    })
  for (const activity of lesson.activities) {
    const done = await service.rpc('complete_activity', {
      p_member: who.id,
      p_activity: activity,
      p_lesson: lesson.lessonId,
      p_due_at: tomorrow,
    })
    expect(done.error).toBeNull()
  }
  await signInAs(page, who)
  // The stars before the review: the lesson's and the day's.
  const starsBefore = await stars(page)
  await expect(page.getByRole('link', { name: m('home.keepLearning') })).toBeVisible()
  await expect(invite(page)).toHaveCount(0)

  // One day later.
  await makeReviewItemsDue(who.id)
  await page.goto('/')
  await expect(invite(page)).toBeVisible()
  await invite(page)
    .getByRole('link', { name: m('dailyReview.start') })
    .click()
  await expect(page).toHaveURL(/\/review\/daily$/)

  const h1 = page.getByRole('heading', { level: 1 })
  const next = page.getByRole('button', { name: new RegExp(`^(${m('dailyReview.next')}|${m('review.done')})$`) })
  let wrongDone = false
  let rightDone = false
  let previous = ''
  for (let step = 0; step < 3; step++) {
    if (previous) await expect(h1).not.toHaveText(previous)
    await expect(h1).toBeVisible()
    const text = (await h1.innerText()).trim()
    previous = text
    if (text.startsWith('Front ')) {
      await page.getByRole('button', { name: m('dailyReview.showAnswer') }).click()
      const back = page.locator('[data-card-back]')
      await expect(back).toBeFocused()
      expect(await back.evaluate((e) => getComputedStyle(e).animationName)).toBe('none')
      await page.getByRole('button', { name: m('dailyReview.hard'), exact: true }).click()
    } else if (!wrongDone) {
      wrongDone = true
      await page.getByRole('button', { name: /Wrong/ }).click()
      await page.getByRole('button', { name: m('quiz.check'), exact: true }).click()
      // The activity before that quiz, then the next item.
      await expect(page.getByRole('link', { name: new RegExp(m('quiz.replay')) })).toHaveAttribute(
        'href',
        `/lessons/${lesson.lessonId}/1?from=review`,
      )
      // That video offers the way back to the review. Another tab keeps this session as it is.
      const video = await page.context().newPage()
      await video.goto(`/lessons/${lesson.lessonId}/1?from=review`)
      await expect(video.getByRole('link', { name: m('dailyReview.backToReview') })).toHaveAttribute(
        'href',
        '/review/daily',
      )
      await video.goto(`/lessons/${lesson.lessonId}/1`)
      await expect(video.getByRole('link', { name: m('lesson.startQuiz') })).toBeVisible()
      await expect(video.getByRole('link', { name: m('dailyReview.backToReview') })).toHaveCount(0)
      await video.close()
      await next.click()
    } else {
      rightDone = true
      await page.getByRole('button', { name: /Right/ }).click()
      await page.getByRole('button', { name: m('quiz.check'), exact: true }).click()
      await page.getByRole('button', { name: m('dailyReview.good'), exact: true }).click()
    }
  }
  expect(wrongDone && rightDone).toBe(true)
  await expect(h1).toHaveText(m('dailyReview.doneTitle'))
  // The last rating removed the control that had focus: the closing heading takes it.
  await expect(h1).toBeFocused()
  // Every item offered was rated: the last rating ends the review and the end screen shows the star.
  await expect(page.getByText(m('dailyReview.rewardReview'))).toBeVisible()

  // Three ratings, each as the server decided it.
  const stored =
    (await service.from('review_ratings').select('rating, review_item_id').eq('member_id', who.id)).data ?? []
  expect(stored.map((r) => r.rating).sort()).toEqual(['again', 'good', 'hard'])
  expect(
    (await service.from('review_ratings').select('ends_review').eq('member_id', who.id).eq('ends_review', true)).data,
  ).toHaveLength(1)
  const hardItem = (
    await service
      .from('review_items')
      .select('flashcard_id')
      .eq('id', stored.find((r) => r.rating === 'hard')!.review_item_id)
      .single()
  ).data
  expect(hardItem?.flashcard_id).toBe(lesson.cardId)

  // Nothing is offered now, and a reload keeps it so. The finished review added one star: the day was already a learning day.
  await page.goto('/')
  expect(await stars(page)).toBe(starsBefore + 1)
  await expect(page.getByRole('link', { name: m('home.keepLearning') })).toBeVisible()
  await expect(invite(page)).toHaveCount(0)
  await page.reload()
  await expect(invite(page)).toHaveCount(0)
  await page.goto('/review/daily')
  await expect(page).toHaveURL(/\/review$/)
})
