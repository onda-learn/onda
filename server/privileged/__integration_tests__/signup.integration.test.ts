import { createClient } from '@supabase/supabase-js'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { confirmEmailLink, requestCode, verifyCode } from '@/features/access/services/member-service'
import { signUp, signUpOpen } from '@/server/privileged/signup'
import type { Database } from '@/server/supabase/database.types'
import { service, stored } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

const stack = localStack()
const db = service as ReturnType<typeof createClient<Database>>
const fresh = () =>
  createClient<Database>(stack.url, stack.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
// Only the operator writes domain rows, so the test writes them as `postgres`.
const sql = postgres(stack.dbUrl, { max: 1 })
const mailpit = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324'

// Each run lists its own domain, so it never meets the rows of another file.
const domain = `it-${crypto.randomUUID()}.test`
const address = (at = domain) => `it-${crypto.randomUUID()}@${at}`

const userOf = async (email: string) =>
  (await sql`select id from auth.users where email = ${email.toLowerCase()}`)[0] as { id: string } | undefined

// Moves the address past the request interval.
async function later(email: string) {
  const past = new Date(Date.now() - 61_000).toISOString()
  const { error } = await db.from('signup_requests').update({ requested_at: past }).eq('email', email.toLowerCase())
  if (error) throw new Error(error.message)
}

async function mails(email: string): Promise<{ ID: string; Subject: string }[]> {
  const res = await fetch(`${mailpit}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)
  return (await res.json()).messages
}
async function tokenHash(id: string) {
  const message = await (await fetch(`${mailpit}/api/v1/message/${id}`)).json()
  return /token_hash=([\w-]+)/.exec(message.HTML)![1]!
}

beforeAll(async () => {
  await sql`insert into public.signup_domains (domain) values (${domain})`
})

afterAll(async () => {
  await sql`delete from public.signup_domains where domain = ${domain}`
  await sql.end()
})

describe('signUpOpen', () => {
  it('is true while a domain is listed', async () => {
    expect(await signUpOpen(db)).toBe(true)
  })
})

describe('a refused address (E08-REQ-28)', () => {
  for (const [name, at] of [
    ['an unlisted domain', `no-${domain}`],
    ['a subdomain of a listed domain', `sub.${domain}`],
  ]) {
    for (const method of ['password', 'otp'] as const) {
      it(`gives ${name} no account and no email (${method})`, async () => {
        const email = address(at)
        expect(await signUp(db, { email, method })).toEqual({ success: false, error: 'forbidden' })
        expect(await userOf(email)).toBeUndefined()
        expect(await mails(email)).toEqual([])
      })
    }
  }
})

describe('a listed address on a password installation (E08-REQ-27, 30)', () => {
  it('sends one invitation whose link starts a session for a member with no name', async () => {
    const email = address()
    expect(await signUp(db, { email, method: 'password' })).toEqual({ success: true, data: { fresh: true } })
    const sent = await mails(email)
    expect(sent).toHaveLength(1)
    const client = fresh()
    expect(await confirmEmailLink(client, { tokenHash: await tokenHash(sent[0]!.ID), type: 'invite' })).toEqual({
      success: true,
      data: null,
    })
    const user = (await client.auth.getUser()).data.user!
    expect(user.user_metadata.signup).toBe(true)
    expect(await stored('members', { id: user.id })).toMatchObject({ display_name: null })
  })

  it('accepts an upper-case domain', async () => {
    const email = address(domain.toUpperCase())
    expect(await signUp(db, { email, method: 'password' })).toEqual({ success: true, data: { fresh: true } })
    expect(await userOf(email)).toBeDefined()
  })

  it('sends one email for two sign-ups inside 60 seconds', async () => {
    const email = address()
    const first = await signUp(db, { email, method: 'password' })
    expect(await signUp(db, { email, method: 'password' })).toEqual({ ...first, data: { fresh: false } })
    expect(await mails(email)).toHaveLength(1)
  })

  it('answers the same and sends a way in while the invitation is unused and after it is used (E08-REQ-32)', async () => {
    const email = address()
    const first = await signUp(db, { email, method: 'password' })
    // Unused invitation: a fresh email with a fresh link.
    await later(email)
    expect(await signUp(db, { email, method: 'password' })).toEqual(first)
    const sent = await mails(email)
    expect(sent).toHaveLength(2)
    const invited = await tokenHash(sent[0]!.ID)
    expect((await confirmEmailLink(fresh(), { tokenHash: invited, type: 'invite' })).success).toBe(true)
    // Used link, no password: a recovery email whose link gives a session.
    await later(email)
    expect(await signUp(db, { email, method: 'password' })).toEqual(first)
    const all = await mails(email)
    expect(all).toHaveLength(3)
    const client = fresh()
    const recovery = await tokenHash(all[0]!.ID)
    expect((await confirmEmailLink(client, { tokenHash: recovery, type: 'recovery' })).success).toBe(true)
    expect((await client.auth.getSession()).data.session).not.toBeNull()
  })
})

describe('a listed address on a code installation (E08-REQ-27, 31)', () => {
  it('creates the account, sends nothing, and a code then signs the person in', async () => {
    const email = address()
    expect(await signUp(db, { email, method: 'otp' })).toEqual({ success: true, data: { fresh: true } })
    expect(await userOf(email)).toBeDefined()
    expect(await mails(email)).toEqual([])
    const client = fresh()
    expect(await requestCode(client, { email })).toEqual({ success: true, data: null })
    const [sent] = await mails(email)
    const message = await (await fetch(`${mailpit}/api/v1/message/${sent!.ID}`)).json()
    // The length is a stack setting (`otp_length`), so any code Supabase issues is taken.
    const code = /^\s*(\d{6,10})\s*$/m.exec(message.Text)![1]!
    expect(await verifyCode(client, { email, code })).toEqual({ success: true, data: { needsSetup: true } })
    // The address now has an account: the same answer (E08-REQ-32).
    await later(email)
    expect(await signUp(db, { email, method: 'otp' })).toEqual({ success: true, data: { fresh: true } })
  })
})

describe('the sign-up limits', () => {
  it('sends one email for ten sign-ups of one address at once', async () => {
    const email = address()
    const results = await Promise.all(Array.from({ length: 10 }, () => signUp(db, { email, method: 'password' })))
    expect(results.every((result) => result.success)).toBe(true)
    expect(await mails(email)).toHaveLength(1)
  })

  // Rolled back, so a full hour never reaches another test.
  it('answers full once the hour holds 120 addresses', async () => {
    const rollback = new Error('rollback')
    await expect(
      sql.begin(async (tx) => {
        await tx`insert into public.signup_requests (email)
          select n || '@' || ${domain} from generate_series(1, 120) as n`
        const [row] = await tx`select public.claim_signup_request(${address()}) as answer`
        expect(row!.answer).toBe('full')
        throw rollback
      }),
    ).rejects.toBe(rollback)
  })

  it('lets only the server claim a request', async () => {
    const { error } = await fresh().rpc('claim_signup_request', { p_email: address() })
    expect(error?.code).toBe('42501')
  })
})

describe('around sign-up', () => {
  it('rejects a direct sign-up at Supabase Auth (E08-REQ-33)', async () => {
    const email = address()
    const { error } = await fresh().auth.signUp({ email, password: crypto.randomUUID() })
    expect(error?.code).toBe('signup_disabled')
    expect(await userOf(email)).toBeUndefined()
  })

  it('leaves an operator invitation of an unlisted address working (E08-REQ-35)', async () => {
    const email = address(`no-${domain}`)
    expect((await service.auth.admin.inviteUserByEmail(email)).error).toBeNull()
    const [sent] = await mails(email)
    expect(await confirmEmailLink(fresh(), { tokenHash: await tokenHash(sent!.ID), type: 'invite' })).toEqual({
      success: true,
      data: null,
    })
  })

  it('keeps an existing member signing in after the domain is removed (E08-REQ-36)', async () => {
    const gone = `it-${crypto.randomUUID()}.test`
    await sql`insert into public.signup_domains (domain) values (${gone})`
    const email = address(gone)
    expect((await signUp(db, { email, method: 'password' })).success).toBe(true)
    const password = crypto.randomUUID()
    await service.auth.admin.updateUserById((await userOf(email))!.id, { password, email_confirm: true })
    await sql`delete from public.signup_domains where domain = ${gone}`
    expect((await fresh().auth.signInWithPassword({ email, password })).error).toBeNull()
  })
})
