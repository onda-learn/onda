import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sqlstates } from '@/server/sqlstates'
import { callers, lessonTree, newCaller, newFlashcard, publish, type Callers, type Tree } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

// The operator runs this function from the Studio SQL editor, as the database owner (E01-REQ-21).
const sql = postgres(localStack().dbUrl, { max: 2 })
afterAll(() => sql.end())

let c: Callers
let tree: Tree
beforeAll(async () => {
  c = await callers()
  tree = await lessonTree({ publishedBy: c.admin.id })
})

const rollback = new Error('rollback')

describe('public.learning_return_counts', () => {
  it('returns two counts and no member id (E01-REQ-21.1)', async () => {
    const one = await newCaller()
    const two = await newCaller()
    const day = (n: number) => new Date(Date.UTC(2025, 0, n, 12)).toISOString()
    const attempt = (tx: postgres.TransactionSql, memberId: string, at: string) => tx`
      insert into public.question_attempts (id, member_id, question_id, lesson_id, response, is_correct, created_at)
      values (${crypto.randomUUID()}, ${memberId}, ${tree.questionId}, ${tree.lessonId}, ${tx.json({ choice_id: crypto.randomUUID() })}, false, ${at})`

    // One snapshot, rolled back: other test files add attempts at the same time.
    let rows: { before: postgres.Row; after: postgres.Row } | undefined
    await sql
      .begin('isolation level repeatable read', async (tx) => {
        const [before] = await tx`select * from public.learning_return_counts()`
        await attempt(tx, one.id, day(1))
        await attempt(tx, one.id, day(1))
        await attempt(tx, two.id, day(1))
        await attempt(tx, two.id, day(2))
        const [after] = await tx`select * from public.learning_return_counts()`
        rows = { before: before!, after: after! }
        throw rollback
      })
      .catch((e: unknown) => {
        if (e !== rollback) throw e
      })

    const { before, after } = rows!
    expect(Object.keys(after!).sort()).toEqual(['members_multi_day', 'members_one_day'])
    expect(Number(after!.members_one_day) - Number(before!.members_one_day)).toBe(1)
    expect(Number(after!.members_multi_day) - Number(before!.members_multi_day)).toBe(1)
  })

  it('counts a day with only a review rating', async () => {
    const draft = await lessonTree()
    const cardId = await newFlashcard(draft.lessonId)
    await publish(draft.lessonId, c.admin.id)
    const one = await newCaller()
    const day = (n: number) => new Date(Date.UTC(2025, 0, n, 12)).toISOString()

    let rows: { before: postgres.Row; mid: postgres.Row; after: postgres.Row } | undefined
    await sql
      .begin('isolation level repeatable read', async (tx) => {
        const [before] = await tx`select * from public.learning_return_counts()`
        const [item] = await tx`
          insert into public.review_items (member_id, lesson_id, flashcard_id, due_at)
          values (${one.id}, ${draft.lessonId}, ${cardId}, ${day(1)}) returning id`
        const rate = (at: string) => tx`
          insert into public.review_ratings (id, member_id, review_item_id, rating, created_at)
          values (${crypto.randomUUID()}, ${one.id}, ${item!.id}, 'good', ${at})`
        await rate(day(1))
        const [mid] = await tx`select * from public.learning_return_counts()`
        await rate(day(2))
        const [after] = await tx`select * from public.learning_return_counts()`
        rows = { before: before!, mid: mid!, after: after! }
        throw rollback
      })
      .catch((e: unknown) => {
        if (e !== rollback) throw e
      })

    const { before, mid, after } = rows!
    expect(Number(mid.members_one_day) - Number(before.members_one_day)).toBe(1)
    expect(Number(after.members_one_day) - Number(before.members_one_day)).toBe(0)
    expect(Number(after.members_multi_day) - Number(before.members_multi_day)).toBe(1)
  })

  it('refuses member, admin and signed-out sessions (E01-REQ-21.2)', async () => {
    for (const who of [c.member, c.admin, c.anon]) {
      const r = await who.client.rpc('learning_return_counts')
      expect(r.data).toBeNull()
      expect(r.error).not.toBeNull()
    }
  })

  it('refuses a session in its own body with a custom SQLSTATE, even for a caller who may execute it', async () => {
    const code = await sql
      .begin(async (tx) => {
        await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: c.member.id, role: 'authenticated' })}, true)`
        await tx`select * from public.learning_return_counts()`
      })
      .then(
        () => null,
        (e: { code?: string }) => e.code,
      )
    expect(code).toBe(sqlstates.telemetryRefused)
  })
})
