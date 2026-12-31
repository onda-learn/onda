import { beforeAll, describe, expect, it } from 'vitest'
import { completeActivity, scoreAnswer } from '@/server/privileged/learning-records'
import {
  callers,
  draftLesson,
  insert,
  newCaller,
  publish,
  service,
  setMember,
  share,
  update,
  videoContent,
  type Callers,
} from '@/tests/support/onda-db'

let c: Callers

type Fixture = {
  lessonId: string
  videoId: string
  quizId: string
  questions: { id: string; right: string; wrong: string; explanations: Record<string, string> }[]
}

// A lesson with a Video and a Quiz of two questions, each with a key. `shown`: how many questions the Quiz asks.
async function fixture(publishedBy?: string, authorId = c.admin.id, shown?: number): Promise<Fixture> {
  const lessonId = await draftLesson({ created_by: authorId })
  const videoId = (
    await insert('lesson_activities', { lesson_id: lessonId, kind: 'video', position: 1, content: videoContent })
  ).id as string
  const content = shown ? { questions_shown: shown } : {}
  const quizId = (await insert('lesson_activities', { lesson_id: lessonId, kind: 'quiz', position: 2, content }))
    .id as string
  const questions: Fixture['questions'] = []
  for (const position of [1, 2]) {
    const [right, wrong] = [crypto.randomUUID(), crypto.randomUUID()]
    const content = {
      prompt: `Question ${position}`,
      choices: [
        { id: right, text: 'Right' },
        { id: wrong, text: 'Wrong' },
      ],
    }
    const id = (
      await insert('quiz_questions', {
        activity_id: quizId,
        lesson_id: lessonId,
        kind: 'single_choice',
        position,
        content,
      })
    ).id as string
    const explanations = { [right]: `why ${position} right`, [wrong]: `why ${position} wrong` }
    await insert('quiz_question_keys', {
      question_id: id,
      lesson_id: lessonId,
      key: { correct_choice_id: right, explanations },
    })
    questions.push({ id, right, wrong, explanations })
  }
  if (publishedBy) await publish(lessonId, publishedBy)
  return { lessonId, videoId, quizId, questions }
}

const attempts = async (memberId: string, lessonId: string) =>
  (
    await service
      .from('question_attempts')
      .select('id, question_id, is_correct, created_at')
      .eq('member_id', memberId)
      .eq('lesson_id', lessonId)
  ).data ?? []
const progress = async (memberId: string, lessonId: string) =>
  (await service.from('activity_progress').select('activity_id').eq('member_id', memberId).eq('lesson_id', lessonId))
    .data ?? []

const answer = (
  who: Callers['member'],
  q: Fixture['questions'][number],
  choiceId: string,
  attemptId = crypto.randomUUID(),
) => scoreAnswer({ member: who.client, service }, who.id, { attemptId, questionId: q.id, choiceId })
const finish = (who: Callers['member'], activityId: string) =>
  completeActivity({ member: who.client, service }, who.id, { activityId })

beforeAll(async () => {
  c = await callers()
})

describe('scoreAnswer', () => {
  it('returns the result and that choice’s explanation only (E01-REQ-09.2)', async () => {
    const f = await fixture(c.admin.id)
    const [q] = f.questions
    const wrong = await answer(c.member, q!, q!.wrong)
    expect(wrong).toEqual({
      success: true,
      data: { isCorrect: false, explanation: 'why 1 wrong', progressSaved: true, quizComplete: false },
    })
    const right = await answer(c.member, q!, q!.right)
    expect(right).toEqual({
      success: true,
      data: { isCorrect: true, explanation: 'why 1 right', progressSaved: true, quizComplete: true },
    })
    for (const r of [wrong, right]) expect(JSON.stringify(r)).not.toContain(q!.right.slice(0, 8))
  })

  it('refuses a choice of another question with invalid and stores nothing (E01-REQ-09.3)', async () => {
    const f = await fixture(c.admin.id)
    const [q1, q2] = f.questions
    const member = c.member
    const before = (await attempts(member.id, f.lessonId)).length
    expect(await answer(member, q1!, q2!.right)).toEqual({ success: false, error: 'invalid' })
    expect((await attempts(member.id, f.lessonId)).length).toBe(before)
  })

  it('stores one attempt and returns the same result for a repeated attempt id (E01-REQ-10.1)', async () => {
    const f = await fixture(c.admin.id)
    const attemptId = crypto.randomUUID()
    const first = await answer(c.member, f.questions[0]!, f.questions[0]!.wrong, attemptId)
    const second = await answer(c.member, f.questions[0]!, f.questions[0]!.wrong, attemptId)
    expect(second).toEqual(first)
    expect((await attempts(c.member.id, f.lessonId)).filter((a) => a.id === attemptId)).toHaveLength(1)
  })

  it('does not return another member’s stored attempt for the same id', async () => {
    const f = await fixture(c.admin.id)
    const attemptId = crypto.randomUUID()
    await answer(c.member, f.questions[0]!, f.questions[0]!.right, attemptId)
    expect(await answer(c.other, f.questions[0]!, f.questions[0]!.right, attemptId)).toEqual({
      success: false,
      error: 'conflict',
    })
  })

  it('keeps every attempt of a member, retries included, with its time (E01-REQ-25.1)', async () => {
    const f = await fixture(c.admin.id)
    const q = f.questions[0]!
    await answer(c.member, q, q.wrong)
    await answer(c.member, q, q.right)
    const rows = (await attempts(c.member.id, f.lessonId)).filter((a) => a.question_id === q.id)
    expect(rows.map((r) => r.is_correct).sort()).toEqual([false, true])
    expect(rows.every((r) => Date.parse(r.created_at as string) > 0)).toBe(true)
  })

  it('stores Quiz progress once, after one right answer by default (E01-REQ-12.2)', async () => {
    const f = await fixture(c.admin.id)
    const [q1, q2] = f.questions
    const who = await newCaller()
    const first = await answer(who, q1!, q1!.right)
    expect(first).toMatchObject({ success: true, data: { progressSaved: true, quizComplete: true } })
    expect(await progress(who.id, f.lessonId)).toEqual([{ activity_id: f.quizId }])
    // A wrong answer in a complete Quiz changes nothing about its completion.
    expect(await answer(who, q2!, q2!.wrong)).toMatchObject({ data: { quizComplete: true } })
    expect(await progress(who.id, f.lessonId)).toHaveLength(1)
  })

  it('does not complete a Quiz on wrong answers, and completes it on the right one after', async () => {
    const f = await fixture(c.admin.id)
    const [q1, q2] = f.questions
    const who = await newCaller()
    for (const q of [q1!, q2!]) {
      expect(await answer(who, q, q.wrong)).toMatchObject({ data: { progressSaved: true, quizComplete: false } })
    }
    expect(await progress(who.id, f.lessonId)).toEqual([])
    expect(await answer(who, q1!, q1!.right)).toMatchObject({ data: { quizComplete: true } })
    expect(await progress(who.id, f.lessonId)).toEqual([{ activity_id: f.quizId }])
  })

  it('counts distinct questions answered right up to the number the Quiz shows', async () => {
    const f = await fixture(c.admin.id, c.admin.id, 2)
    const [q1, q2] = f.questions
    const who = await newCaller()
    await answer(who, q1!, q1!.wrong)
    await answer(who, q1!, q1!.right)
    await answer(who, q1!, q1!.right)
    expect(await answer(who, q2!, q2!.wrong)).toMatchObject({ data: { quizComplete: false } })
    expect(await progress(who.id, f.lessonId)).toEqual([])
    expect(await answer(who, q2!, q2!.right)).toMatchObject({ data: { quizComplete: true } })
    expect(await progress(who.id, f.lessonId)).toEqual([{ activity_id: f.quizId }])
  })

  // The right answer of the earlier visit is stored as an attempt only, as after a visit that was left.
  it('counts right answers from an earlier visit', async () => {
    const f = await fixture(c.admin.id, c.admin.id, 2)
    const [q1, q2] = f.questions
    const who = await newCaller()
    await insert('question_attempts', {
      id: crypto.randomUUID(),
      member_id: who.id,
      question_id: q1!.id,
      lesson_id: f.lessonId,
      response: { choice_id: q1!.right },
      is_correct: true,
      created_at: '2026-01-01T00:00:00Z',
    })
    expect(await answer(who, q2!, q2!.right)).toMatchObject({ data: { quizComplete: true } })
  })

  it('keeps a Quiz completed under the old rule complete after a wrong answer', async () => {
    const f = await fixture(c.admin.id, c.admin.id, 2)
    const q = f.questions[0]!
    const who = await newCaller()
    await insert('activity_progress', { member_id: who.id, activity_id: f.quizId, lesson_id: f.lessonId })
    expect(await answer(who, q, q.wrong)).toMatchObject({ data: { quizComplete: true } })
    expect(await progress(who.id, f.lessonId)).toEqual([{ activity_id: f.quizId }])
    expect(await finish(who, f.quizId)).toEqual({ success: true, data: { saved: true } })
  })

  it('needs every question of a Quiz that shows more than it holds', async () => {
    const f = await fixture(c.admin.id, c.admin.id, 20)
    const [q1, q2] = f.questions
    await answer(c.member, q1!, q1!.right)
    expect(await progress(c.member.id, f.lessonId)).toEqual([])
    await answer(c.member, q2!, q2!.right)
    expect(await progress(c.member.id, f.lessonId)).toEqual([{ activity_id: f.quizId }])
  })

  it('holds for review only the questions the member answered', async () => {
    const f = await fixture(c.admin.id)
    const [q1, q2] = f.questions
    const who = await newCaller()
    const reviewed = async () =>
      (
        (await service.from('review_items').select('question_id').eq('member_id', who.id).eq('lesson_id', f.lessonId))
          .data ?? []
      )
        .map((i) => i.question_id as string)
        .sort()
    await finish(who, f.videoId)
    await answer(who, q1!, q1!.right)
    expect(await reviewed()).toEqual([q1!.id])
    await answer(who, q2!, q2!.right)
    expect(await reviewed()).toEqual([q1!.id, q2!.id].sort())
  })

  it('refuses a suspended member and a deleted lesson, and returns no content (E01-REQ-19.1)', async () => {
    const f = await fixture(c.admin.id)
    const q = f.questions[0]!
    expect(await answer(c.suspended, q, q.right)).toMatchObject({ success: false, error: 'forbidden' })
    expect(await answer(c.removed, q, q.right)).toMatchObject({ success: false, error: 'forbidden' })
    const mid = await answer(c.member, q, q.right)
    expect(mid.success).toBe(true)
    await service.from('lessons').update({ is_deleted: true }).eq('id', f.lessonId)
    expect(await answer(c.member, q, q.right)).toEqual({ success: false, error: 'not_found' })
    expect(await finish(c.member, f.videoId)).toEqual({ success: false, error: 'not_found' })
  })

  it('refuses a member who is suspended mid-lesson', async () => {
    const f = await fixture(c.admin.id)
    const mid = await newCaller()
    expect((await answer(mid, f.questions[0]!, f.questions[0]!.right)).success).toBe(true)
    await setMember(mid.id, { status: 'suspended' })
    expect(await answer(mid, f.questions[0]!, f.questions[0]!.right)).toEqual({ success: false, error: 'forbidden' })
    expect(await finish(mid, f.videoId)).toEqual({ success: false, error: 'forbidden' })
  })

  it('still scores and saves after an admin right is revoked mid-lesson', async () => {
    const f = await fixture(c.admin.id)
    const was = await newCaller({ is_admin: true })
    expect((await answer(was, f.questions[0]!, f.questions[0]!.right)).success).toBe(true)
    await setMember(was.id, { is_admin: false })
    expect((await answer(was, f.questions[1]!, f.questions[1]!.right)).success).toBe(true)
    expect(await finish(was, f.videoId)).toEqual({ success: true, data: { saved: true } })
  })
})

describe('completeActivity', () => {
  it('stores one Video progress row however often ended arrives (E01-REQ-12.1)', async () => {
    const f = await fixture(c.admin.id)
    expect(await finish(c.member, f.videoId)).toEqual({ success: true, data: { saved: true } })
    expect(await finish(c.member, f.videoId)).toEqual({ success: true, data: { saved: true } })
    expect(await progress(c.member.id, f.lessonId)).toEqual([{ activity_id: f.videoId }])
  })

  it('records nothing for a video that was paused or left (E01-REQ-08.2)', async () => {
    const f = await fixture(c.admin.id)
    expect(await progress(c.member.id, f.lessonId)).toEqual([])
  })

  it('saves nothing for a Quiz with too few right answers, and saves it once they are there', async () => {
    const f = await fixture(c.admin.id, c.admin.id, 2)
    const [q1, q2] = f.questions
    const who = await newCaller()
    expect(await finish(who, f.quizId)).toEqual({ success: true, data: { saved: false } })
    await answer(who, q1!, q1!.right)
    await answer(who, q2!, q2!.wrong)
    expect(await finish(who, f.quizId)).toEqual({ success: true, data: { saved: false } })
    expect(await progress(who.id, f.lessonId)).toEqual([])
    await answer(who, q2!, q2!.right)
    expect(await finish(who, f.quizId)).toEqual({ success: true, data: { saved: true } })
  })
})

describe("the author's preview of a draft (E01-REQ-22.2)", () => {
  it('scores with the key and stores no attempt and no progress', async () => {
    const f = await fixture()
    const q = f.questions[0]!
    expect(await answer(c.admin, q, q.right)).toEqual({
      success: true,
      data: { isCorrect: true, explanation: 'why 1 right', progressSaved: true, quizComplete: true },
    })
    expect(await answer(c.admin, f.questions[1]!, f.questions[1]!.wrong)).toMatchObject({
      success: true,
      data: { isCorrect: false },
    })
    expect(await finish(c.admin, f.videoId)).toEqual({ success: true, data: { saved: false } })
    expect(await finish(c.admin, f.quizId)).toEqual({ success: true, data: { saved: false } })
    expect(await attempts(c.admin.id, f.lessonId)).toEqual([])
    expect(await progress(c.admin.id, f.lessonId)).toEqual([])
  })

  // E11-REQ-34: a member who wrote the draft follows it as a learner. Nothing of it is kept: no attempt, no progress, no review item, no reward.
  it('lets a member preview their own draft: it scores on the server and stores nothing', async () => {
    const f = await fixture(undefined, c.member.id)
    const [q1, q2] = f.questions
    expect(await answer(c.member, q1!, q1!.right)).toEqual({
      success: true,
      data: { isCorrect: true, explanation: 'why 1 right', progressSaved: true, quizComplete: true },
    })
    expect(await answer(c.member, q2!, q2!.wrong)).toMatchObject({
      success: true,
      data: { isCorrect: false, explanation: 'why 2 wrong' },
    })
    expect(await finish(c.member, f.videoId)).toEqual({ success: true, data: { saved: false } })
    expect(await finish(c.member, f.quizId)).toEqual({ success: true, data: { saved: false } })
    expect(await attempts(c.member.id, f.lessonId)).toEqual([])
    expect(await progress(c.member.id, f.lessonId)).toEqual([])
    expect(
      (await service.from('review_items').select('id').eq('member_id', c.member.id).eq('lesson_id', f.lessonId)).data,
    ).toEqual([])
  })

  it('shows a member nothing of a draft', async () => {
    const f = await fixture()
    const q = f.questions[0]!
    expect(await answer(c.member, q, q.right)).toEqual({ success: false, error: 'not_found' })
    expect(await finish(c.member, f.videoId)).toEqual({ success: false, error: 'not_found' })
  })

  it('shows an admin who is not the author nothing of a draft', async () => {
    const f = await fixture(undefined, c.member.id)
    const q = f.questions[0]!
    expect(await answer(c.admin, q, q.right)).toEqual({ success: false, error: 'not_found' })
    expect(await finish(c.admin, f.videoId)).toEqual({ success: false, error: 'not_found' })
  })
})

describe('a shared lesson (E11-REQ-44)', () => {
  it('stores attempts, progress and review items for a member who accepted and for the author, like a published one', async () => {
    const f = await fixture(undefined, c.other.id)
    await share(f.lessonId)
    const q = f.questions[0]!
    expect(await answer(c.member, q, q.right)).toEqual({ success: false, error: 'not_found' })
    expect(await finish(c.member, f.videoId)).toEqual({ success: false, error: 'not_found' })
    expect(await attempts(c.member.id, f.lessonId)).toEqual([])
    expect((await c.member.client.rpc('accept_lesson_share', { p_lesson: f.lessonId })).error).toBeNull()
    for (const who of [c.member, c.other]) {
      const [q0, q1] = f.questions
      expect(await answer(who, q0!, q0!.right)).toEqual({
        success: true,
        data: { isCorrect: true, explanation: 'why 1 right', progressSaved: true, quizComplete: true },
      })
      await answer(who, q1!, q1!.wrong)
      expect(await finish(who, f.videoId)).toEqual({ success: true, data: { saved: true } })
      expect(await attempts(who.id, f.lessonId)).toHaveLength(2)
      expect((await progress(who.id, f.lessonId)).map((p) => p.activity_id)).toContain(f.videoId)
    }
    const items =
      (await service.from('review_items').select('id').eq('member_id', c.member.id).eq('lesson_id', f.lessonId)).data ??
      []
    expect(items.length).toBeGreaterThan(0)
  })

  it('keeps the records of a member after the lesson is removed, and answers nothing more', async () => {
    const f = await fixture(undefined, c.other.id)
    await share(f.lessonId)
    expect((await c.member.client.rpc('accept_lesson_share', { p_lesson: f.lessonId })).error).toBeNull()
    await answer(c.member, f.questions[0]!, f.questions[0]!.right)
    await update('lessons', { id: f.lessonId }, { is_deleted: true })
    expect(await attempts(c.member.id, f.lessonId)).toHaveLength(1)
    expect(await answer(c.member, f.questions[1]!, f.questions[1]!.right)).toEqual({
      success: false,
      error: 'not_found',
    })
  })

  it('refuses a suspended member', async () => {
    const f = await fixture(undefined, c.other.id)
    await share(f.lessonId)
    expect(await answer(c.suspended, f.questions[0]!, f.questions[0]!.right)).toEqual({
      success: false,
      error: 'forbidden',
    })
  })
})

describe('optional activities', () => {
  const optional = (activityId: string) => update('lesson_activities', { id: activityId }, { is_optional: true })
  const items = async (memberId: string, lessonId: string) =>
    (await service.from('review_items').select('question_id').eq('member_id', memberId).eq('lesson_id', lessonId))
      .data ?? []

  it('finishes a lesson without its optional Quiz, and reviews an answer given to it later', async () => {
    const f = await fixture(c.admin.id)
    await optional(f.quizId)
    const who = await newCaller()
    await finish(who, f.videoId)
    expect(await items(who.id, f.lessonId)).toEqual([])
    const [q] = f.questions
    await answer(who, q!, q!.right)
    expect(await items(who.id, f.lessonId)).toEqual([{ question_id: q!.id }])
  })

  it('reviews a wrong answer to an optional Quiz of a finished lesson, once', async () => {
    const f = await fixture(c.admin.id)
    await optional(f.quizId)
    const who = await newCaller()
    const [q] = f.questions
    await answer(who, q!, q!.wrong)
    expect(await items(who.id, f.lessonId)).toEqual([])
    await finish(who, f.videoId)
    expect(await items(who.id, f.lessonId)).toEqual([{ question_id: q!.id }])

    const later = await newCaller()
    await finish(later, f.videoId)
    await answer(later, q!, q!.wrong)
    await answer(later, q!, q!.wrong)
    expect(await items(later.id, f.lessonId)).toEqual([{ question_id: q!.id }])
    expect(await progress(later.id, f.lessonId)).toEqual([{ activity_id: f.videoId }])
  })

  it('does not finish a lesson with only its optional step done', async () => {
    const f = await fixture(c.admin.id)
    await optional(f.quizId)
    const who = await newCaller()
    const [q] = f.questions
    await answer(who, q!, q!.right)
    expect(await progress(who.id, f.lessonId)).toEqual([{ activity_id: f.quizId }])
    expect(await items(who.id, f.lessonId)).toEqual([])
  })
})
