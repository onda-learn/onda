import { createClient } from '@supabase/supabase-js'
import postgres from 'postgres'
import { describe, expect, it } from 'vitest'
import { completeFirstRun, requestCode, verifyCode } from '@/features/access/services/member-service'
import { service, setMember, stored } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

const stack = localStack()
const fresh = () =>
  createClient(stack.url, stack.publishableKey, { auth: { persistSession: false, autoRefreshToken: false } })
const hasSession = async (client: ReturnType<typeof fresh>) => (await client.auth.getSession()).data.session !== null

// A member and a valid code for them. The Admin API hands the code over, so no mail is read.
async function withCode(state: Parameters<typeof setMember>[1] & { display_name?: string } = {}) {
  const email = `it-${crypto.randomUUID()}@example.test`
  const created = await service.auth.admin.createUser({ email, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  const id = created.data.user.id
  if (Object.keys(state).length > 0) await setMember(id, state)
  const link = await service.auth.admin.generateLink({ type: 'magiclink', email })
  if (link.error) throw new Error(link.error.message)
  return { id, email, code: link.data.properties.email_otp }
}

describe('requestCode', () => {
  it('answers the same for a known and an unknown email, and creates no account', async () => {
    const known = await withCode()
    const unknown = `nobody-${crypto.randomUUID()}@example.test`
    const a = await requestCode(fresh(), { email: known.email })
    const b = await requestCode(fresh(), { email: unknown })
    expect(a).toEqual({ success: true, data: null })
    expect(b).toEqual(a)
    const { data } = await service.auth.admin.listUsers({ perPage: 1000 })
    expect(data.users.some((u) => u.email === unknown)).toBe(false)
  })

  it('answers the same when the code is asked for again at once', async () => {
    const a = await withCode()
    const first = await requestCode(fresh(), { email: a.email })
    expect(await requestCode(fresh(), { email: a.email })).toEqual(first)
  })
})

describe('verifyCode', () => {
  it('opens a session for an active member with a name, and reports the first-run signal (E08-REQ-12.1, 13.1)', async () => {
    const named = await withCode({ display_name: 'Lan' })
    const unnamed = await withCode()
    const c1 = fresh()
    expect(await verifyCode(c1, { email: named.email, code: named.code })).toEqual({
      success: true,
      data: { needsSetup: false },
    })
    expect(await hasSession(c1)).toBe(true)
    expect(await verifyCode(fresh(), { email: unnamed.email, code: unnamed.code })).toEqual({
      success: true,
      data: { needsSetup: true },
    })
  })

  it('gives one error for a wrong, a used and an unknown-email code, and no session (E08-REQ-12.2)', async () => {
    const a = await withCode()
    const wrong = fresh()
    const wrongCode = await verifyCode(wrong, { email: a.email, code: a.code === '00000000' ? '00000001' : '00000000' })
    expect(wrongCode).toEqual({ success: false, error: 'unauthenticated' })
    expect(await hasSession(wrong)).toBe(false)

    expect((await verifyCode(fresh(), a)).success).toBe(true)
    const used = fresh()
    expect(await verifyCode(used, a)).toEqual(wrongCode)
    expect(await hasSession(used)).toBe(false)

    expect(
      await verifyCode(fresh(), { email: `nobody-${crypto.randomUUID()}@example.test`, code: '12345678' }),
    ).toEqual(wrongCode)
  })

  it('gives that error for an expired code too', async () => {
    const a = await withCode()
    const sql = postgres(stack.dbUrl)
    try {
      await sql`update auth.users set recovery_sent_at = now() - interval '2 days' where id = ${a.id}`
      await sql`update auth.one_time_tokens set created_at = now() - interval '2 days' where user_id = ${a.id}`
    } finally {
      await sql.end()
    }
    const client = fresh()
    expect(await verifyCode(client, a)).toEqual({ success: false, error: 'unauthenticated' })
    expect(await hasSession(client)).toBe(false)
  })

  for (const [name, state] of [
    ['suspended', { status: 'suspended' }],
    ['removed', { is_deleted: true }],
  ] as const) {
    it(`signs a ${name} member out and returns forbidden (E08-REQ-14.1)`, async () => {
      const a = await withCode(state)
      const client = fresh()
      expect(await verifyCode(client, a)).toEqual({ success: false, error: 'forbidden' })
      expect(await hasSession(client)).toBe(false)
    })
  }
})

describe('completeFirstRun without a password', () => {
  it('sets the display name and leaves the password alone', async () => {
    const a = await withCode()
    const client = fresh()
    expect((await verifyCode(client, a)).success).toBe(true)
    expect(await completeFirstRun(client, a.id, { displayName: 'Minh' })).toEqual({ success: true, data: null })
    expect(await stored('members', { id: a.id })).toMatchObject({ display_name: 'Minh' })
  })

  it('writes the nickname and the avatar in the same row update', async () => {
    const a = await withCode()
    const client = fresh()
    expect((await verifyCode(client, a)).success).toBe(true)
    expect(await completeFirstRun(client, a.id, { displayName: 'Minh', nickname: 'Min', avatar: 'otter' })).toEqual({
      success: true,
      data: null,
    })
    expect(await stored('members', { id: a.id })).toMatchObject({
      display_name: 'Minh',
      nickname: 'Min',
      avatar: 'otter',
      status: 'active',
      is_admin: false,
    })
  })

  it('leaves the avatar empty when none is picked', async () => {
    const a = await withCode()
    const client = fresh()
    expect((await verifyCode(client, a)).success).toBe(true)
    expect((await completeFirstRun(client, a.id, { displayName: 'Minh', nickname: null })).success).toBe(true)
    expect(await stored('members', { id: a.id })).toMatchObject({ nickname: null, avatar: null })
  })
})
