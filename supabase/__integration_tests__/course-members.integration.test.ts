import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  callers,
  insert,
  service,
  setMember,
  stored,
  type Caller,
  type Callers,
  type Row,
} from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

// Two connections: one holds the removal, one watches who waits for it.
const sql = postgres(localStack().dbUrl, { max: 2 })
afterAll(() => sql.end())

let c: Callers
beforeAll(async () => {
  c = await callers()
})

// Names and addresses carry a fresh token, so a search only finds the rows of its own test.
const token = () => crypto.randomUUID().replaceAll('-', '').slice(0, 12)
const newCourse = async (extra: Row = {}) =>
  (await insert('courses', { title: 'Course', created_by: c.member.id, ...extra })).id as string
async function person(state: Parameters<typeof setMember>[1] = {}, email = `it-${crypto.randomUUID()}@example.test`) {
  const { data, error } = await service.auth.admin.createUser({ email, email_confirm: true })
  if (error) throw new Error(error.message)
  if (Object.keys(state).length > 0) await setMember(data.user.id, state)
  return data.user.id
}

type Candidate = { id: string; name: string; email: string; added: boolean }
type Listed = { id: string; name: string; created_at: string }
const candidates = async (who: Caller, p_course: string, p_search: string) => {
  const { data, error } = await who.client.rpc('course_candidates', { p_course, p_search })
  return { code: error?.code ?? null, rows: (data ?? []) as Candidate[] }
}
const found = async (course: string, search: string) =>
  (await candidates(c.member, course, search)).rows.map((r) => r.id)
const names = async (who: Caller, p_course: string, after: Listed | null = null, p_limit = 100) => {
  const { data, error } = await who.client.rpc('course_member_names', {
    p_course,
    p_after_at: after?.created_at ?? null,
    p_after_id: after?.id ?? null,
    p_limit,
  })
  return { code: error?.code ?? null, rows: (data ?? []) as Listed[] }
}

describe('course_candidates', () => {
  it('matches a part of the name it shows, with and without accents and đ, and lists by name', async () => {
    const id = await newCourse()
    const t = token()
    const [dang, nick] = await Promise.all([
      person({ display_name: `Đặng Thị Hồng ${t}` }),
      person({ display_name: ' ', nickname: `Bé Đậu ${t}` }),
      person({ display_name: `Zed ${t}`, nickname: `Khuất ${t}` }),
    ])
    for (const search of [`Đặng Thị Hồng ${t}`, `dang thi hong ${t}`, `  HỒNG ${t}  `, `Hồng ${t}`.normalize('NFD')]) {
      expect(await found(id, search)).toEqual([dang])
    }
    expect(await found(id, `be dau ${t}`)).toEqual([nick])
    // A nickname behind a display name is not shown, so it is not matched.
    expect(await found(id, `khuat ${t}`)).toEqual([])
    const { rows } = await candidates(c.member, id, `dang thi hong ${t}`)
    expect(rows.map((r) => r.name)).toEqual([`Đặng Thị Hồng ${t}`])
    const all = (await candidates(c.member, id, t)).rows
    expect(all.map((r) => r.name)).toEqual([`Bé Đậu ${t}`, `Đặng Thị Hồng ${t}`, `Zed ${t}`])
    expect(all.slice(0, 2).map((r) => r.id)).toEqual([nick, dang])
    expect(Object.keys(rows[0]!).sort()).toEqual(['added', 'email', 'id', 'name'])
  })

  it('reads % and _ as plain characters', async () => {
    const id = await newCourse()
    const t = token()
    const [literal] = await Promise.all([person({ display_name: `a_b%${t}` }), person({ display_name: `axbx${t}` })])
    expect(await found(id, `_b%${t}`)).toEqual([literal])
    expect(await found(id, `a_b_${t}`)).toEqual([])
    expect(await found(id, `a%${t}`)).toEqual([])
  })

  it('gives no row for under 2 characters, even spelled as more', async () => {
    const id = await newCourse()
    await person({ display_name: `Ê ${token()}` })
    for (const search of ['', ' ', 'e', '  e  ', 'ê'.normalize('NFD'), '\u0301\u0301']) {
      expect(await candidates(c.member, id, search)).toEqual({ code: null, rows: [] })
    }
  })

  it('matches a whole email ignoring case, never a part, and masks it', async () => {
    const id = await newCourse()
    const t = token()
    const emails = [`hong.${t}@example.test`, `x@${t}.test`, `ab@${t}.test`]
    const ids = await Promise.all(emails.map((email) => person({ display_name: 'Someone' }, email)))
    const masked = [`ho…@example.test`, `…@${t}.test`, `a…@${t}.test`]
    for (const [i, email] of emails.entries()) {
      const { rows } = await candidates(c.member, id, ` ${email.toUpperCase()} `)
      expect(rows).toEqual([{ id: ids[i], name: 'Someone', email: masked[i], added: false }])
    }
    for (const part of [`hong.${t}`, `${t}@example.test`, `@${t}.test`, `${t}.test`]) {
      expect(await found(id, part)).toEqual([])
    }
  })

  it('leaves out suspended and deleted members, and says who is on the list now', async () => {
    const id = await newCourse()
    const t = token()
    const email = `gone-${t}@example.test`
    const [on, off] = await Promise.all([
      person({ display_name: `A ${t}` }),
      person({ display_name: `B ${t}` }),
      person({ display_name: `C ${t}`, status: 'suspended' }, email),
      person({ display_name: `D ${t}`, is_deleted: true }),
    ])
    await insert('course_members', { course_id: id, member_id: on })
    await insert('course_members', { course_id: id, member_id: off, is_deleted: true })
    const { rows } = await candidates(c.member, id, t)
    expect(rows.map((r) => [r.id, r.added])).toEqual([
      [on, true],
      [off, false],
    ])
    expect(await found(id, email)).toEqual([])
  })

  it('gives at most 21, one past the 20 the service shows', async () => {
    const id = await newCourse()
    const t = token()
    await Promise.all(Array.from({ length: 22 }, (_, i) => person({ display_name: `${t} ${100 + i}` })))
    const { rows } = await candidates(c.member, id, t)
    expect(rows.map((r) => r.name)).toEqual(Array.from({ length: 21 }, (_, i) => `${t} ${100 + i}`))
  })
})

describe('course_member_names', () => {
  it('lists the live members newest first and pages across rows added at one moment', async () => {
    const id = await newCourse()
    const [old, tieA, tieB, suspended, deleted, removed] = await Promise.all([
      person({ display_name: 'Old' }),
      person({ display_name: 'Đỗ' }),
      person({ nickname: 'Bí' }),
      person({ status: 'suspended' }),
      person({ is_deleted: true }),
      person(),
    ])
    await insert('course_members', { course_id: id, member_id: old })
    // One statement, so both rows hold the same created_at.
    const { error } = await service.from('course_members').insert([
      { course_id: id, member_id: tieA },
      { course_id: id, member_id: tieB },
    ])
    expect(error).toBeNull()
    expect((await stored('course_members', { course_id: id, member_id: tieA }))?.created_at).toBe(
      (await stored('course_members', { course_id: id, member_id: tieB }))?.created_at,
    )
    await insert('course_members', { course_id: id, member_id: suspended })
    await insert('course_members', { course_id: id, member_id: deleted })
    await insert('course_members', { course_id: id, member_id: removed, is_deleted: true })

    const ties = [tieA, tieB].sort()
    const all = (await names(c.member, id)).rows
    expect(all.map((r) => r.id)).toEqual([suspended, ...ties, old])
    expect(all.map((r) => r.name)).toEqual(['', ...ties.map((m) => (m === tieA ? 'Đỗ' : 'Bí')), 'Old'])
    expect(Object.keys(all[0]!).sort()).toEqual(['created_at', 'id', 'name'])

    const paged: Listed[] = []
    for (let i = 0; i < all.length; i++) paged.push(...(await names(c.member, id, paged.at(-1) ?? null, 1)).rows)
    expect(paged).toEqual(all)
    expect((await names(c.member, id, paged.at(-1), 1)).rows).toEqual([])
    expect((await names(c.member, id, null, 100_000)).rows).toEqual(all)
  })
})

describe('join_course beside a removal', () => {
  it('waits for the removal and refuses, so the caller does not come back', async () => {
    const id = await newCourse({ status: 'published' })
    await insert('course_members', { course_id: id, member_id: c.other.id })
    let joined: Promise<string | null> | undefined
    await sql.begin(async (tx) => {
      await tx`update public.course_members set is_deleted = true where course_id = ${id} and member_id = ${c.other.id}`
      const [self] = await tx`select pg_backend_pid() as pid`
      joined = Promise.resolve(c.other.client.rpc('join_course', { p_course: id })).then((r) => r.error?.code ?? null)
      // Commit only once the join waits on this transaction.
      await expect
        .poll(
          async () =>
            (await sql`select 1 from pg_stat_activity where ${self!.pid} = any(pg_blocking_pids(pid))`).length,
        )
        .toBe(1)
    })
    expect(await joined).toBe('ON030')
    expect((await names(c.member, id)).rows).toEqual([])
  })
})

describe('who may call', () => {
  it("lets an admin find and list the members of another member's course", async () => {
    const id = await newCourse()
    const t = token()
    const added = await person({ display_name: `Admin sees ${t}` })
    await insert('course_members', { course_id: id, member_id: added })
    expect((await candidates(c.admin, id, t)).rows.map((r) => [r.id, r.added])).toEqual([[added, true]])
    expect((await names(c.admin, id)).rows.map((r) => r.id)).toEqual([added])
  })

  it('refuses everyone but the active owner or an admin, and everyone for a deleted course', async () => {
    const id = await newCourse({ status: 'published' })
    await insert('course_members', { course_id: id, member_id: c.other.id })
    const [held, gone] = await Promise.all([newCourse({ created_by: c.suspended.id }), newCourse({ is_deleted: true })])
    const refused: [Caller, string, string][] = [
      [c.other, id, 'ON030'],
      [c.admin, gone, 'ON030'],
      [c.suspended, id, 'ON030'],
      [c.suspended, held, 'ON030'],
      [c.removed, id, 'ON030'],
      [c.member, gone, 'ON030'],
      [c.member, crypto.randomUUID(), 'ON030'],
      [c.anon, id, '42501'],
    ]
    for (const [who, course, code] of refused) {
      // Also a search too short to match, so the refusal never depends on the input.
      for (const search of ['it', 'i']) expect(await candidates(who, course, search)).toEqual({ code, rows: [] })
      expect(await names(who, course)).toEqual({ code, rows: [] })
    }
    expect((await names(c.member, id)).code).toBeNull()
  })
})
