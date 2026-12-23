import { beforeAll, describe, expect, it } from 'vitest'
import {
  callers,
  canRead,
  errorCode,
  insert,
  lessonTree,
  newFlashcard,
  only,
  readers,
  service,
  type Callers,
  type Tree,
} from '@/tests/support/onda-db'

let c: Callers
let tree: Tree
beforeAll(async () => {
  c = await callers()
  tree = await lessonTree({ publishedBy: c.admin.id })
})

const dueAt = () => new Date(Date.now() + 86_400_000).toISOString()
const itemRow = (memberId: string, t: Tree = tree) => ({
  member_id: memberId,
  lesson_id: t.lessonId,
  question_id: t.questionId,
  due_at: dueAt(),
})
const newItem = async (memberId: string) =>
  (await insert('review_items', itemRow(memberId, await lessonTree({ publishedBy: c.admin.id })))).id as string
const attemptOf = async (memberId: string, t: Tree, isCorrect: boolean) =>
  (
    await insert('question_attempts', {
      id: crypto.randomUUID(),
      member_id: memberId,
      question_id: t.questionId,
      lesson_id: t.lessonId,
      response: { choice_id: crypto.randomUUID() },
      is_correct: isCorrect,
    })
  ).id as string
const itemCode = async (r: Record<string, unknown>) => errorCode(service.from('review_items').insert(r))
const ratingCode = async (r: Record<string, unknown>) => errorCode(service.from('review_ratings').insert(r))

// A fresh item of a fresh lesson, so a test owns its rows.
async function fresh(memberId: string) {
  const t = await lessonTree({ publishedBy: c.admin.id })
  const item = (await insert('review_items', itemRow(memberId, t))).id as string
  return { t, item }
}

describe('review_items and review_ratings: access (E09-REQ-1)', () => {
  it('lets only the member read their own items and ratings; no admin and no other member reads them', async () => {
    const own = await newItem(c.member.id)
    expect(await readers(c, 'review_items', { id: own })).toEqual(only('member'))
    expect(await readers(c, 'review_items', { id: await newItem(c.admin.id) })).toEqual(only('admin'))

    const { t, item } = await fresh(c.member.id)
    const rating = {
      id: crypto.randomUUID(),
      member_id: c.member.id,
      review_item_id: item,
      rating: 'good',
      attempt_id: await attemptOf(c.member.id, t, true),
    }
    await insert('review_ratings', rating)
    expect(await readers(c, 'review_ratings', { id: rating.id })).toEqual(only('member'))
  })

  it('hides a suspended or removed member’s own items from them', async () => {
    expect(await canRead(c.suspended, 'review_items', { id: await newItem(c.suspended.id) })).toBe(false)
    expect(await canRead(c.removed, 'review_items', { id: await newItem(c.removed.id) })).toBe(false)
  })

  it('gives no caller a write right on either table', async () => {
    const own = await newItem(c.member.id)
    for (const who of ['admin', 'member', 'other', 'suspended', 'removed', 'anon'] as const) {
      const client = c[who].client
      const me = c[who].id || crypto.randomUUID() // a signed-out caller has no id
      const made = await client.from('review_items').insert(itemRow(me))
      const changed = await client.from('review_items').update({ due_at: dueAt() }).eq('id', own)
      const removed = await client.from('review_items').delete().eq('id', own)
      const rated = await client
        .from('review_ratings')
        .insert({ id: crypto.randomUUID(), member_id: me, review_item_id: own, rating: 'good' })
      for (const r of [made, changed, removed, rated]) expect(r.error?.code, who).toBe('42501')
    }
  })

  it('gives the server no update on a rating and no delete anywhere', async () => {
    const { t, item } = await fresh(c.member.id)
    const id = (
      await insert('review_ratings', {
        id: crypto.randomUUID(),
        member_id: c.member.id,
        review_item_id: item,
        rating: 'good',
        attempt_id: await attemptOf(c.member.id, t, true),
      })
    ).id as string
    expect(await errorCode(service.from('review_ratings').update({ rating: 'easy' }).eq('id', id))).toBe('42501')
    expect(await errorCode(service.from('review_ratings').delete().eq('id', id))).toBe('42501')
    expect(await errorCode(service.from('review_items').delete().eq('id', item))).toBe('42501')
  })
})

describe('review_items: constraints', () => {
  it('names exactly one of a question and a flashcard', async () => {
    const t = await lessonTree({ publishedBy: c.admin.id })
    const card = await newFlashcard(t.lessonId)
    expect(await itemCode({ ...itemRow(c.member.id, t), flashcard_id: card })).toBe('23514')
    expect(await itemCode({ member_id: c.member.id, lesson_id: t.lessonId, due_at: dueAt() })).toBe('23514')
    expect(
      await itemCode({ member_id: c.member.id, lesson_id: t.lessonId, flashcard_id: card, due_at: dueAt() }),
    ).toBeNull()
  })

  it('keeps one item per member and target, and checks the target belongs to the lesson', async () => {
    const t = await lessonTree({ publishedBy: c.admin.id })
    expect(await itemCode(itemRow(c.member.id, t))).toBeNull()
    expect(await itemCode(itemRow(c.member.id, t))).toBe('23505')
    expect(await itemCode(itemRow(c.other.id, t))).toBeNull()
    const elsewhere = await lessonTree({ publishedBy: c.admin.id })
    expect(await itemCode({ ...itemRow(c.admin.id, t), lesson_id: elsewhere.lessonId })).toBe('23503')
    expect(
      await itemCode({
        member_id: c.member.id,
        lesson_id: elsewhere.lessonId,
        flashcard_id: await newFlashcard(t.lessonId),
        due_at: dueAt(),
      }),
    ).toBe('23503')
  })

  it('keeps schedule a JSON object of at most 2 KiB, and stores an item only for a published lesson', async () => {
    const t = await lessonTree({ publishedBy: c.admin.id })
    expect(await itemCode({ ...itemRow(c.member.id, t), schedule: [] })).toBe('23514')
    expect(await itemCode({ ...itemRow(c.member.id, t), schedule: { pad: 'x'.repeat(2048) } })).toBe('23514')
    expect(await itemCode(itemRow(c.member.id, await lessonTree()))).toBe('23514')
    expect((await insert('review_items', itemRow(c.member.id, t))).schedule).toEqual({})
  })
})

describe('review_ratings: constraints', () => {
  it('keeps the four ratings, and the item of the rating’s own member', async () => {
    const { t, item } = await fresh(c.member.id)
    const base = { member_id: c.member.id, review_item_id: item, attempt_id: await attemptOf(c.member.id, t, true) }
    expect(await ratingCode({ ...base, id: crypto.randomUUID(), rating: 'perfect' })).toBe('23514')
    expect(await ratingCode({ ...base, id: crypto.randomUUID(), member_id: c.other.id, rating: 'good' })).not.toBeNull()
  })

  it('needs a correct attempt of the item’s question for hard, good and easy, and a wrong one for again', async () => {
    const { t, item } = await fresh(c.member.id)
    const rate = async (rating: string, attempt: string | null, memberId = c.member.id) =>
      ratingCode({ id: crypto.randomUUID(), member_id: memberId, review_item_id: item, rating, attempt_id: attempt })
    const right = await attemptOf(c.member.id, t, true)
    const wrong = await attemptOf(c.member.id, t, false)
    expect(await rate('good', null)).toBe('23514')
    expect(await rate('again', right)).toBe('23514')
    expect(await rate('good', wrong)).toBe('23514')
    const strangers = await attemptOf(c.other.id, t, true)
    expect(await rate('good', strangers)).toBe('23514')
    const otherLesson = await lessonTree({ publishedBy: c.admin.id })
    expect(await rate('good', await attemptOf(c.member.id, otherLesson, true))).toBe('23514')
    expect(await rate('hard', right)).toBeNull()
    expect(await rate('easy', right)).toBe('23505')
    expect(await rate('again', wrong)).toBeNull()
  })

  it('refuses an attempt on a flashcard rating, and takes a flashcard rating without one', async () => {
    const t = await lessonTree({ publishedBy: c.admin.id })
    const item = (
      await insert('review_items', {
        member_id: c.member.id,
        lesson_id: t.lessonId,
        flashcard_id: await newFlashcard(t.lessonId),
        due_at: dueAt(),
      })
    ).id as string
    const rate = (attempt: string | null) =>
      ratingCode({
        id: crypto.randomUUID(),
        member_id: c.member.id,
        review_item_id: item,
        rating: 'good',
        attempt_id: attempt,
      })
    expect(await rate(await attemptOf(c.member.id, t, true))).toBe('23514')
    expect(await rate(null)).toBeNull()
  })
})
