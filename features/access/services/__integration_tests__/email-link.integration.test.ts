import { createClient } from '@supabase/supabase-js'
import postgres from 'postgres'
import { describe, expect, it } from 'vitest'
import { confirmEmailLink, setPassword } from '@/features/access/services/member-service'
import { service, setMember, stored } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

const stack = localStack()
const fresh = () =>
  createClient(stack.url, stack.publishableKey, { auth: { persistSession: false, autoRefreshToken: false } })
const hasSession = async (client: ReturnType<typeof fresh>) => (await client.auth.getSession()).data.session !== null

// An existing member and a recovery link for them, as Studio would send it.
async function recoveryLink(state: Parameters<typeof setMember>[1] = {}) {
  const email = `it-${crypto.randomUUID()}@example.test`
  const created = await service.auth.admin.createUser({
    email,
    password: `pw-${crypto.randomUUID()}`,
    email_confirm: true,
  })
  if (created.error) throw new Error(created.error.message)
  const id = created.data.user.id
  await setMember(id, state)
  const link = await service.auth.admin.generateLink({ type: 'recovery', email })
  if (link.error) throw new Error(link.error.message)
  return { id, email, tokenHash: link.data.properties.hashed_token }
}

describe('confirmEmailLink (E08-REQ-21.1, 22.1)', () => {
  it('starts a session from a valid recovery link', async () => {
    const a = await recoveryLink()
    const client = fresh()
    expect(await confirmEmailLink(client, { tokenHash: a.tokenHash, type: 'recovery' })).toEqual({
      success: true,
      data: null,
    })
    expect(await hasSession(client)).toBe(true)
  })

  it('starts a session from a valid invitation link', async () => {
    const email = `it-${crypto.randomUUID()}@example.test`
    const link = await service.auth.admin.generateLink({ type: 'invite', email })
    if (link.error) throw new Error(link.error.message)
    const client = fresh()
    expect(await confirmEmailLink(client, { tokenHash: link.data.properties.hashed_token, type: 'invite' })).toEqual({
      success: true,
      data: null,
    })
    expect(await hasSession(client)).toBe(true)
  })

  it('refuses a reused link and creates no session', async () => {
    const a = await recoveryLink()
    expect((await confirmEmailLink(fresh(), { tokenHash: a.tokenHash, type: 'recovery' })).success).toBe(true)
    const second = fresh()
    expect(await confirmEmailLink(second, { tokenHash: a.tokenHash, type: 'recovery' })).toEqual({
      success: false,
      error: 'invalid',
    })
    expect(await hasSession(second)).toBe(false)
  })

  it('refuses an expired link and creates no session', async () => {
    const a = await recoveryLink()
    const sql = postgres(stack.dbUrl)
    try {
      await sql`update auth.users set recovery_sent_at = now() - interval '2 days' where id = ${a.id}`
      await sql`update auth.one_time_tokens set created_at = now() - interval '2 days' where user_id = ${a.id}`
    } finally {
      await sql.end()
    }
    const client = fresh()
    expect(await confirmEmailLink(client, { tokenHash: a.tokenHash, type: 'recovery' })).toEqual({
      success: false,
      error: 'invalid',
    })
    expect(await hasSession(client)).toBe(false)
  })

  it('refuses a token that never existed', async () => {
    const client = fresh()
    expect(await confirmEmailLink(client, { tokenHash: 'not-a-token', type: 'invite' })).toEqual({
      success: false,
      error: 'invalid',
    })
    expect(await hasSession(client)).toBe(false)
  })

  it('refuses a suspended member and leaves no session', async () => {
    const a = await recoveryLink({ status: 'suspended' })
    const client = fresh()
    expect(await confirmEmailLink(client, { tokenHash: a.tokenHash, type: 'recovery' })).toEqual({
      success: false,
      error: 'forbidden',
    })
    expect(await hasSession(client)).toBe(false)
  })
})

describe('recovery keeps rights (E08-REQ-23.1)', () => {
  it('leaves is_admin and status unchanged after a new password', async () => {
    const a = await recoveryLink({ is_admin: true })
    const client = fresh()
    expect((await confirmEmailLink(client, { tokenHash: a.tokenHash, type: 'recovery' })).success).toBe(true)
    expect(await setPassword(client, a.id, { password: 'a-new-password-1' })).toEqual({ success: true, data: null })
    expect(await stored('members', { id: a.id })).toMatchObject({ is_admin: true, status: 'active' })
    const signedIn = await fresh().auth.signInWithPassword({ email: a.email, password: 'a-new-password-1' })
    expect(signedIn.error).toBeNull()
  })
})
