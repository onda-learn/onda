import { beforeAll, describe, expect, it } from 'vitest'
import { deriveOcean } from '@/features/ocean/services/derive-ocean'
import { readOceanFacts } from '@/server/privileged/ocean-reads'
import { callers, insert, lessonTree, service, update, type Callers, type Tree } from '@/tests/support/onda-db'

let c: Callers

beforeAll(async () => {
  c = await callers()
})

const facts = (who: Callers['member']) => readOceanFacts({ member: who.client, service }, who.id)
const ocean = async (who: Callers['member']) => {
  const r = await facts(who)
  if (!r.success) throw new Error(r.error)
  return { facts: r.data, ocean: deriveOcean({ ...r.data, timeZone: 'UTC', now: new Date().toISOString() }) }
}

// A published lesson of two activities that `who` has finished and answered.
async function finishedLesson(who: Callers['member']): Promise<Tree> {
  const tree = await lessonTree({ publishedBy: c.admin.id })
  await insert('question_attempts', {
    member_id: who.id,
    question_id: tree.questionId,
    lesson_id: tree.lessonId,
    response: { choice_id: crypto.randomUUID() },
    is_correct: false,
    id: crypto.randomUUID(),
  })
  for (const activity_id of [tree.videoId, tree.quizId])
    await insert('activity_progress', { member_id: who.id, activity_id, lesson_id: tree.lessonId })
  return tree
}

describe('readOceanFacts', () => {
  it('returns the member’s completions, answers and each lesson’s activity count and title (E06-REQ-03.1)', async () => {
    const member = (await callers()).member
    const tree = await finishedLesson(member)
    const { facts: f, ocean: o } = await ocean(member)
    expect(f.completions.map((x) => x.activityId).sort()).toEqual([tree.videoId, tree.quizId].sort())
    expect(f.attempts).toHaveLength(1)
    expect(f.activityCounts[tree.lessonId]).toBe(2)
    expect(f.titles[tree.lessonId]).toBe('Lesson')
    expect(o.lessons.map((l) => l.lessonId)).toEqual([tree.lessonId])
    expect(o.stars).toMatchObject({ daily: 1, lesson: 3, total: 4 })
  })

  it('keeps every star and coral when an admin removes the lesson (E06-REQ-02.5)', async () => {
    const member = (await callers()).member
    const tree = await finishedLesson(member)
    const before = await ocean(member)

    const removed = await c.admin.client.from('lessons').update({ is_deleted: true }).eq('id', tree.lessonId)
    expect(removed.error).toBeNull()
    // The member can no longer read the lesson, so a read through the member client alone would lose the coral.
    expect((await member.client.from('lessons').select('id').eq('id', tree.lessonId)).data).toEqual([])
    expect((await member.client.from('lesson_activities').select('id').eq('lesson_id', tree.lessonId)).data).toEqual([])

    const after = await ocean(member)
    expect(after.ocean).toEqual(before.ocean)
    expect(after.ocean.lessons.map((l) => l.lessonId)).toEqual([tree.lessonId])
    // The removed lesson's title is not handed on.
    expect(after.facts.titles[tree.lessonId]).toBeNull()
  })

  it('reads past one page of answers', async () => {
    const member = (await callers()).member
    const tree = await lessonTree({ publishedBy: c.admin.id })
    const rows = Array.from({ length: 1005 }, () => ({
      id: crypto.randomUUID(),
      member_id: member.id,
      question_id: tree.questionId,
      lesson_id: tree.lessonId,
      response: { choice_id: crypto.randomUUID() },
      is_correct: false,
    }))
    const stored = await service.from('question_attempts').insert(rows)
    expect(stored.error).toBeNull()
    expect((await ocean(member)).facts.attempts).toHaveLength(1005)
  })

  it('shows another member and an admin none of the first member’s data (E06-REQ-03.5)', async () => {
    const owner = (await callers()).member
    const tree = await finishedLesson(owner)

    for (const who of [c.other, c.admin]) {
      const own = await ocean(who)
      expect(own.facts.completions.some((x) => x.lessonId === tree.lessonId)).toBe(false)
      expect(own.facts.attempts).toEqual([])
      expect(own.facts.activityCounts[tree.lessonId]).toBeUndefined()
      expect(own.ocean.lessons).toEqual([])
      // Naming the owner changes nothing: the member client's rows decide, and RLS hides the owner's.
      const named = await readOceanFacts({ member: who.client, service }, owner.id)
      expect(named).toEqual({ success: false, error: 'forbidden' })
      for (const table of ['activity_progress', 'question_attempts']) {
        expect((await who.client.from(table).select('id').eq('member_id', owner.id)).data).toEqual([])
      }
    }
  })

  it('refuses a suspended, removed or signed-out caller', async () => {
    expect(await facts(c.suspended)).toEqual({ success: false, error: 'forbidden' })
    expect(await facts(c.removed)).toEqual({ success: false, error: 'forbidden' })
    expect((await facts(c.anon)).success).toBe(false)
  })
})

describe('readOceanFacts after a lesson update', () => {
  it('counts only the steps in use, and marks the completion of a retired one', async () => {
    const member = (await callers()).member
    const tree = await finishedLesson(member)
    await update('lesson_activities', { id: tree.videoId }, { retired_at: new Date().toISOString() })

    const { facts: f, ocean: o } = await ocean(member)
    expect(f.activityCounts[tree.lessonId]).toBe(1)
    expect(f.completions.find((x) => x.activityId === tree.videoId)?.extra).toBe(true)
    expect(o.lessons.map((l) => l.lessonId)).toEqual([tree.lessonId])
  })
})

it('counts an optional step as a learning day, not toward the lesson', async () => {
  const member = (await callers()).member
  const tree = await lessonTree({ publishedBy: c.admin.id })
  await update('lesson_activities', { id: tree.quizId }, { is_optional: true })
  const complete = (activity_id: string) =>
    insert('activity_progress', { member_id: member.id, activity_id, lesson_id: tree.lessonId })
  await complete(tree.quizId)
  const before = await ocean(member)
  expect(before.facts.activityCounts[tree.lessonId]).toBe(1)
  expect(before.ocean.stars).toMatchObject({ daily: 1, lesson: 0 })
  await complete(tree.videoId)
  expect((await ocean(member)).ocean.stars).toMatchObject({ daily: 1, lesson: 3 })
})
