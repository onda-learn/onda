import postgres from 'postgres'
import { afterAll, describe, expect, it } from 'vitest'
import { may } from '@/server/agents/definitions'
import { runTool } from '@/server/agents/tool'
import { tools } from '@/server/agents/tools'
import { insert, lessonTree, newCaller, publish, service, update, type Caller } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

const sql = postgres(localStack().dbUrl, { max: 2 })
afterAll(() => sql.end())

type Path = {
  lessons: { lesson: string; day: string }[]
  weakQuestions: { question: string; lesson: string }[]
  reviewWaits: boolean
  stars: number
  streak: number
}
const call = async (key: string, who: Caller, conversation = { lessonId: null, context: null }) => {
  const outcome = await runTool(
    tools[key]!,
    {},
    {
      sql,
      member: { id: who.id, isAdmin: false },
      agent: may,
      conversation,
      loaded: new Set(),
      gates: new Map(),
      calls: 0,
    },
  )
  if (!outcome.ok) throw new Error(`${key}: ${outcome.code}`)
  return outcome.value as Path
}

// A published lesson the member finished, with its review items already due.
async function finished(who: Caller, admin: Caller, title: string) {
  const tree = await lessonTree()
  await update('lessons', { id: tree.lessonId }, { title })
  await publish(tree.lessonId, admin.id)
  // Only an answered question becomes a review item.
  await answer(who, tree, true)
  for (const activity of [tree.videoId, tree.quizId]) {
    const { error } = await service.rpc('complete_activity', {
      p_member: who.id,
      p_activity: activity,
      p_lesson: tree.lessonId,
      p_due_at: new Date(Date.now() - 60_000).toISOString(),
    })
    if (error) throw new Error(error.message)
  }
  return tree
}
const answer = (who: Caller, tree: { lessonId: string; questionId: string }, isCorrect: boolean) =>
  insert('question_attempts', {
    id: crypto.randomUUID(),
    member_id: who.id,
    question_id: tree.questionId,
    lesson_id: tree.lessonId,
    response: { choice_id: crypto.randomUUID() },
    is_correct: isCorrect,
  })

describe('get_learner', () => {
  it('returns the name, the nickname and the language, and no nickname when there is none', async () => {
    const withNick = await newCaller({ display_name: 'Lan Tran', nickname: 'Lan', locale: 'vi' })
    const without = await newCaller({ display_name: 'Minh', locale: 'en' })
    expect(await call('get_learner', withNick)).toEqual({ display_name: 'Lan Tran', nickname: 'Lan', language: 'vi' })
    expect(await call('get_learner', without)).toEqual({ display_name: 'Minh', language: 'en' })
  })
})

describe('get_learning_path', () => {
  it('returns finished lessons with their day, the wrong question with its lesson, a waiting review, stars and streak', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const first = await finished(member, admin, 'First lesson')
    await finished(member, admin, 'Second lesson')
    await answer(member, first, false)
    const path = await call('get_learning_path', member)
    expect(path.lessons.map((l) => l.lesson).toSorted()).toEqual(['First lesson', 'Second lesson'])
    expect(path.lessons[0]!.day).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(path.weakQuestions).toEqual([{ question: 'Pick one', lesson: 'First lesson' }])
    expect(path.reviewWaits).toBe(true)
    expect(path.streak).toBe(1)
    expect(path.stars).toBe(7)
  })

  it('counts a lesson finished without its optional step, not one with only that step', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const trees = [await lessonTree(), await lessonTree()]
    for (const [i, tree] of trees.entries()) {
      await update('lessons', { id: tree.lessonId }, { title: ['Done', 'Peeked'][i] })
      await update('lesson_activities', { id: tree.quizId }, { is_optional: true })
      await publish(tree.lessonId, admin.id)
      await insert('activity_progress', {
        member_id: member.id,
        activity_id: i === 0 ? tree.videoId : tree.quizId,
        lesson_id: tree.lessonId,
      })
    }
    const path = await call('get_learning_path', member)
    expect(path.lessons.map((l) => l.lesson)).toEqual(['Done'])
    expect(path.stars).toBe(4)
  })

  it('shows nothing of another member', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const other = await newCaller()
    const tree = await finished(member, admin, 'Mine')
    await answer(member, tree, false)
    expect(await call('get_learning_path', other)).toEqual({
      lessons: [],
      weakQuestions: [],
      reviewWaits: false,
      stars: 0,
      streak: 0,
    })
  })

  it('leaves out a lesson since deleted, and holds no key or explanation', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const kept = await finished(member, admin, 'Kept')
    const deleted = await finished(member, admin, 'Deleted')
    for (const t of [kept, deleted]) await answer(member, t, false)
    await update('lessons', { id: deleted.lessonId }, { is_deleted: true })
    const path = await call('get_learning_path', member)
    expect(path.lessons.map((l) => l.lesson)).toEqual(['Kept'])
    expect(path.weakQuestions).toEqual([{ question: 'Pick one', lesson: 'Kept' }])
    const text = JSON.stringify(path)
    expect(text).not.toMatch(/Deleted|correct|explanation|choice/i)
  })

  it('holds a question only while its latest checked answer is wrong', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const tree = await finished(member, admin, 'Lesson')
    await answer(member, tree, false)
    await new Promise((r) => setTimeout(r, 20))
    await answer(member, tree, true)
    expect((await call('get_learning_path', member)).weakQuestions).toEqual([])
  })
})
