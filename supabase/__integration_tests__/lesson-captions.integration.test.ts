import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  activeMembers,
  callers,
  deleters,
  draftLesson,
  errorCode,
  insert,
  inserters,
  lessonTree,
  newCaptions,
  only,
  readers,
  service,
  stored,
  update,
  updaters,
  videoContent,
  type Callers,
  type Tree,
} from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

// Two connections, for the test that holds one write open while another starts.
const sql = postgres(localStack().dbUrl, { max: 2 })
afterAll(() => sql.end())

let c: Callers
beforeAll(async () => {
  c = await callers()
})

const table = 'lesson_captions'
const passages = [
  { start: 0, text: 'Xin chào.' },
  { start: 6.5, text: 'Câu hỏi mở.' },
]
const row = (t: Pick<Tree, 'lessonId' | 'videoId'>, extra: Record<string, unknown> = {}) => ({
  id: crypto.randomUUID(),
  activity_id: t.videoId,
  lesson_id: t.lessonId,
  language: 'vi',
  passages,
  ...extra,
})
const draft = () => lessonTree({ authorId: c.member.id })
const code = (r: Record<string, unknown>) => errorCode(service.from(table).insert(r))

// A track is a part of a draft, so it is written before the lesson leaves `draft`.
async function treeWithCaptions(state: { shared?: boolean; published?: boolean; deleted?: boolean } = {}) {
  const t = await draft()
  const id = await newCaptions(t)
  if (state.shared)
    await update('lessons', { id: t.lessonId }, { status: 'shared', shared_at: new Date().toISOString() })
  if (state.published)
    await update(
      'lessons',
      { id: t.lessonId },
      { status: 'published', published_at: new Date().toISOString(), published_by: c.admin.id },
    )
  if (state.deleted) await update('lessons', { id: t.lessonId }, { is_deleted: true })
  return { ...t, id }
}
const keyIn = (state: Parameters<typeof treeWithCaptions>[0]) => async () => ({
  id: (await treeWithCaptions(state)).id,
})

describe('lesson_captions: access follows the lesson', () => {
  it('shows a track to the author of a draft, to those who read a shared lesson, to active members once published, and to no one once deleted', async () => {
    expect(await readers(c, table, { id: (await treeWithCaptions()).id })).toEqual(only('member'))
    const shared = await treeWithCaptions({ shared: true })
    expect(await readers(c, table, { id: shared.id })).toEqual(only('member', 'admin'))
    expect((await c.other.client.rpc('accept_lesson_share', { p_lesson: shared.lessonId })).error).toBeNull()
    expect(await readers(c, table, { id: shared.id })).toEqual(activeMembers)
    expect(await readers(c, table, { id: (await treeWithCaptions({ published: true })).id })).toEqual(activeMembers)
    expect(await readers(c, table, { id: (await treeWithCaptions({ published: true, deleted: true })).id })).toEqual(
      only(),
    )
  })

  it('lets only the author add a track, and only to a draft', async () => {
    const into = (make: () => Promise<Tree>) => async () => {
      const r = row(await make())
      return { row: r, key: { id: r.id } }
    }
    expect(await inserters(c, table, into(draft))).toEqual(only('member'))
    expect(
      await inserters(
        c,
        table,
        into(() => lessonTree({ authorId: c.member.id, shared: true })),
      ),
    ).toEqual(only())
    expect(
      await inserters(
        c,
        table,
        into(() => lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })),
      ),
    ).toEqual(only())
  })

  it('lets only the author change or remove a track, and only in a draft', async () => {
    const patch = { passages: [{ start: 1, text: 'Khác.' }] }
    expect(await updaters(c, table, keyIn({}), patch)).toEqual(only('member'))
    expect(await deleters(c, table, keyIn({}))).toEqual(only('member'))
    for (const state of [{ shared: true }, { published: true }]) {
      expect(await updaters(c, table, keyIn(state), patch)).toEqual(only())
      expect(await deleters(c, table, keyIn(state))).toEqual(only())
    }
  })
})

describe('lesson_captions: constraints', () => {
  it('accepts one track for each language of a Video', async () => {
    const t = await draft()
    expect(await code(row(t))).toBeNull()
    expect(await code(row(t))).toBe('23505')
    expect(await code(row(t, { language: 'fr' }))).toBeNull()
  })

  it('refuses the language of the lesson, which is the transcript, from both sides', async () => {
    const t = await draft()
    expect(await code(row(t, { language: 'en' }))).toBe('23514')
    expect(await code(row(t))).toBeNull()
    expect(await errorCode(service.from('lessons').update({ content_language: 'vi' }).eq('id', t.lessonId))).toBe(
      '23514',
    )
    expect(await errorCode(service.from('lessons').update({ content_language: 'fr' }).eq('id', t.lessonId))).toBeNull()
  })

  it('counts tags that differ only in case as one language', async () => {
    const t = await lessonTree({ authorId: c.member.id })
    expect(await code(row(t, { language: 'pt-BR' }))).toBeNull()
    expect(await code(row(t, { language: 'pt-br' }))).toBe('23505')
    expect(await errorCode(service.from('lessons').update({ content_language: 'pt-br' }).eq('id', t.lessonId))).toBe(
      '23514',
    )
  })

  it('makes a change of the lesson language wait for a track being written', async () => {
    const t = await draft()
    await sql.begin(async (writer) => {
      await writer`insert into public.lesson_captions (activity_id, lesson_id, language, passages) values (${t.videoId}, ${t.lessonId}, 'vi', ${writer.json(passages)})`
      const change = sql.begin(async (other) => {
        await other`set local lock_timeout = '300ms'`
        await other`update public.lessons set content_language = 'vi' where id = ${t.lessonId}`
      })
      // 55P03: the wait ran out. Without the lock the change would pass, and the language would exist twice.
      await expect(change).rejects.toMatchObject({ code: '55P03' })
    })
  })

  it('refuses a track of a lesson that is no draft, from any writer, also when the share commits while the write waits', async () => {
    const shared = await lessonTree({ authorId: c.member.id, shared: true })
    expect(await code(row(shared))).toBe('23514')

    const t = await draft()
    let write!: PromiseLike<string | null>
    await sql.begin(async (sharer) => {
      await sharer`update public.lessons set status = 'shared', shared_at = now() where id = ${t.lessonId}`
      write = errorCode(c.member.client.from(table).insert(row(t))).then((e) => e)
      // The share commits only once the insert waits for its lock.
      await expect
        .poll(
          async () =>
            (
              await sql`select 1 from pg_stat_activity where wait_event_type = 'Lock' and query ilike '%lesson_captions%' and pid <> pg_backend_pid()`
            ).length,
        )
        .toBeGreaterThan(0)
    })
    expect(await write).toBe('23514')
  })

  it('refuses a value that is no language tag', async () => {
    const t = await draft()
    for (const language of ['', 'Vietnamese', 'VI', 'v', 'vi_VN'])
      expect(await code(row(t, { language })), language).toBe('23514')
    expect(await code(row(t, { language: 'pt-BR' }))).toBeNull()
  })

  it('refuses passages that are empty, out of order, of another shape or over 256 KiB', async () => {
    const t = await draft()
    const bad = [
      [],
      { start: 0, text: 'a' },
      [
        { start: 5, text: 'b' },
        { start: 2, text: 'a' },
      ],
      [{ start: '0', text: 'a' }],
      [{ start: 0 }],
      [{ start: 0, text: 'x'.repeat(256 * 1024) }],
    ]
    for (const value of bad)
      expect(await code(row(t, { passages: value })), JSON.stringify(value).slice(0, 60)).toBe('23514')
    expect(await code(row(t, { passages: [{ start: 0, text: 'x'.repeat(250 * 1024) }] }))).toBeNull()
  })

  it('refuses a track on a Quiz, and on a Video of another lesson', async () => {
    const [t, other] = [await draft(), await draft()]
    expect(await code(row(t, { activity_id: t.quizId }))).toBe('23514')
    expect(await code(row(t, { activity_id: other.videoId }))).toBe('23503')
  })

  it('goes with its Video when the author deletes that from a draft', async () => {
    const lessonId = await draftLesson({ created_by: c.member.id })
    const videoId = (
      await insert('lesson_activities', { lesson_id: lessonId, kind: 'video', position: 1, content: videoContent })
    ).id as string
    const id = await newCaptions({ lessonId, videoId })
    expect(await errorCode(c.member.client.from('lesson_activities').delete().eq('id', videoId))).toBeNull()
    expect(await stored(table, { id })).toBeNull()
  })
})
