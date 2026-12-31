import postgres from 'postgres'
import { afterAll, expect, it } from 'vitest'
import { buildOceanView } from '@/features/ocean/services/build-ocean-view'
import { getMemberList, getMemberOcean } from '@/features/ocean/services/member-reads'
import { treasureIds } from '@/features/ocean/services/treasures'
import { readOceanFacts } from '@/server/privileged/ocean-reads'
import { organizationTimeZone } from '@/server/settings/time-zone'
import {
  insert,
  lessonTree,
  newCaller,
  publish,
  service,
  setMember,
  signedOut,
  update,
  type Caller,
} from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

const sql = postgres(localStack().dbUrl, { max: 2 })
afterAll(() => sql.end())

// Names share a tag, so the order among them does not depend on other rows.
const tag = crypto.randomUUID().slice(0, 8)

// Treasures with item numbers 1..count, opened one day apart in that order. Only the database itself may write them.
async function give(memberId: string, count: number, opened = true) {
  if (count === 0) return
  await sql`
    with c as (
      insert into public.courses (title) select 'Sea' from generate_series(1, ${count}::int) returning id
    ), n as (select id, row_number() over () as n from c)
    insert into public.course_treasures (member_id, course_id, cycle, item, opened_at)
    select ${memberId}, id, case when ${opened}::boolean then 1 else 2 end, n,
      case when ${opened}::boolean then timestamptz '2026-01-01' + n * interval '1 day' end
    from n`
}

async function named(display_name: string, treasures = 0, nickname?: string) {
  const caller = await newCaller({ display_name, ...(nickname !== undefined && { nickname }) })
  await give(caller.id, treasures)
  return caller
}

async function listed(viewer: Caller, ids: string[]) {
  const list = await getMemberList(viewer.client, viewer.id)
  if (!list.success) throw new Error(list.error)
  return list.data.filter((m) => ids.includes(m.id))
}

it('lists named active members, most opened treasures first, then by shown name', async () => {
  const many = await named(`${tag} z`, 18)
  const b = await named(`${tag} a`, 1, `  ${tag} c  `)
  const a = await named(`${tag} b`, 1, '   ')
  const chests = await named(`${tag} 0`)
  await give(chests.id, 2, false)
  const suspended = await named(`${tag} s`, 3)
  await setMember(suspended.id, { status: 'suspended' })
  const removed = await named(`${tag} r`, 3)
  await setMember(removed.id, { is_deleted: true })
  const nameless = await newCaller({ display_name: ' ', nickname: ' ' })
  await give(nameless.id, 3)
  const all = [many, b, a, chests, suspended, removed, nameless].map((c) => c.id)

  const rows = await listed(a, all)
  expect(rows).toEqual([
    {
      id: many.id,
      name: `${tag} z`,
      avatar: null,
      isYou: false,
      treasures: treasureIds.slice(2, 18).reverse(),
    },
    { id: a.id, name: `${tag} b`, avatar: null, isYou: true, treasures: ['pearl'] },
    { id: b.id, name: `${tag} c`, avatar: null, isYou: false, treasures: ['pearl'] },
    { id: chests.id, name: `${tag} 0`, avatar: null, isYou: false, treasures: [] },
  ])

  const visit = await getMemberOcean(a.client, many.id.toUpperCase())
  expect(visit.success && visit.data.treasures).toEqual(treasureIds.slice(0, 18))
  const unopened = await getMemberOcean(a.client, chests.id)
  expect(unopened.success && unopened.data.treasures).toEqual([])
  for (const id of [suspended.id, removed.id, nameless.id, crypto.randomUUID(), 'not-an-id'])
    expect(await getMemberOcean(a.client, id)).toEqual({ success: false, error: 'not_found' })

  const raw = await a.client.rpc('member_list').eq('id', many.id)
  expect(Object.keys(raw.data![0]!).sort()).toEqual(['avatar', 'id', 'items', 'name', 'place'])
  const one = await a.client.rpc('member_ocean', { p_member: many.id })
  expect(Object.keys(one.data![0]!).sort()).toEqual(['avatar', 'items', 'name', 'pieces'])

  expect((await suspended.client.rpc('member_list')).data).toEqual([])
  expect((await suspended.client.rpc('member_ocean', { p_member: many.id })).data).toEqual([])
  const anon = signedOut().client
  for (const result of [await anon.rpc('member_list'), await anon.rpc('member_ocean', { p_member: many.id })]) {
    expect(result.data).toBeNull()
    expect(result.error?.code).toBe('42501')
  }
})

it('counts the visited member’s reef pieces as their own ocean does, without opening their records', async () => {
  const learner = await named(`${tag} learner`)
  const viewer = await named(`${tag} viewer`)
  const admin = await newCaller({ is_admin: true, display_name: `${tag} admin` })
  const [plain, optional, partial, removed] = await Promise.all([
    lessonTree(),
    lessonTree(),
    lessonTree(),
    lessonTree(),
  ])
  await update('lesson_activities', { id: optional.quizId }, { is_optional: true })
  for (const tree of [plain, optional, partial, removed]) await publish(tree.lessonId, admin.id)
  const done = [
    [plain, plain.videoId],
    [plain, plain.quizId],
    [optional, optional.videoId],
    [partial, partial.videoId],
    [removed, removed.videoId],
    [removed, removed.quizId],
  ] as const
  for (const [tree, activity_id] of done)
    await insert('activity_progress', { activity_id, lesson_id: tree.lessonId, member_id: learner.id })
  await update('lessons', { id: removed.lessonId }, { is_deleted: true })

  const facts = await readOceanFacts({ member: learner.client, service }, learner.id)
  if (!facts.success) throw new Error(facts.error)
  const own = buildOceanView(facts.data, organizationTimeZone(), new Date().toISOString(), learner.id)
  expect(own.corals).toHaveLength(3)
  expect(await getMemberOcean(viewer.client, learner.id)).toEqual({
    success: true,
    data: { name: `${tag} learner`, avatar: null, pieces: 3, visitorKey: own.visitorKey, treasures: [] },
  })

  await give(learner.id, 1)
  for (const caller of [viewer, admin])
    for (const table of ['course_treasures', 'activity_progress'])
      expect((await caller.client.from(table).select('member_id').eq('member_id', learner.id)).data).toEqual([])
})
