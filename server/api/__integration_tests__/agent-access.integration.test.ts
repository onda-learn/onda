import { createHash } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import postgres from 'postgres'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { POST as collectRoute } from '@/app/api/v1/pairings/collect/route'
import { POST as startRoute } from '@/app/api/v1/pairings/route'
import { POST as endRoute } from '@/app/api/v1/session/end/route'
import { POST as renewRoute } from '@/app/api/v1/session/renew/route'
import { GET as sessionRoute } from '@/app/api/v1/session/route'
import { answerPairing } from '@/server/privileged/agent-pairing-server'
import { newCaller, setMember, type Caller } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'
import pkg from '../../../package.json'

// The route modules read the settings at call time, so setting them here is early enough.
const stack = vi.hoisted(() => ({}) as { url: string; publishableKey: string })
vi.mock('server-only', () => ({}))
const local = localStack()
Object.assign(stack, local)
process.env.SUPABASE_URL = local.url
process.env.SUPABASE_PUBLISHABLE_KEY = local.publishableKey
process.env.SUPABASE_SECRET_KEY = local.secretKey

const sql = postgres(local.dbUrl, { max: 1 })
const mailpit = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324'
const sha256 = (text: string) => createHash('sha256').update(text).digest('hex')
const addresses: string[] = []
const newAddress = () => {
  const address = `it-${crypto.randomUUID()}`
  addresses.push(address)
  return address
}

// The installation limit is shared by every run of the hour, so this file takes its rows back.
afterAll(async () => {
  await sql`delete from public.agent_pairings where address_hash in ${sql(addresses.map(sha256))}`
  await sql.end()
})

type Answer = {
  success: boolean
  data?: any // eslint-disable-line @typescript-eslint/no-explicit-any
  error?: string
  issues?: { field: string }[]
}
const request = (path: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`http://onda.test/api/v1/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
const read = async (response: Response) => (await response.json()) as Answer
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` })

const start = async (address = newAddress()) =>
  read(await startRoute(request('pairings', {}, { 'X-Forwarded-For': `10.0.0.1, ${address} ` })))
const newPairing = async () => (await start()).data as { code: string; secret: string; expiresAt: string }
const collect = async (secret: string) => read(await collectRoute(request('pairings/collect', { secret })))
const renew = async (refreshToken: string) => read(await renewRoute(request('session/renew', { refreshToken })))
const session = async (headers: Record<string, string>) =>
  read(await sessionRoute(request('session', undefined, headers)))

async function connect(member: Caller) {
  const pairing = await newPairing()
  expect(await answerPairing(member.id, pairing.code, 'confirm')).toEqual({
    success: true,
    data: { status: 'confirmed', device: null },
  })
  const answer = await collect(pairing.secret)
  expect(answer.data.status).toBe('connected')
  return answer.data.session as { accessToken: string; refreshToken: string; expiresAt: string; endsAt: string }
}

const sessionId = (token: string) =>
  JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString()).session_id as string
const endOf = async (token: string) =>
  (await sql`select not_after from auth.sessions where id = ${sessionId(token)}`)[0]!.not_after as Date
const daysAhead = (date: string | Date) => (new Date(date).getTime() - Date.now()) / 86_400_000

const refused = { success: false, error: 'not_found' }

describe('starting a pairing', () => {
  it('returns a code and a secret, and stores the hash of the secret only', async () => {
    const answer = await start()
    expect(Object.keys(answer.data).sort()).toEqual(['code', 'expiresAt', 'path', 'pollSeconds', 'secret'])
    expect(answer.data.code).toMatch(/^[BCFGHJKLMNPQRSTVXZ]{4}-[BCFGHJKLMNPQRSTVXZ]{4}$/)
    expect([answer.data.path, answer.data.pollSeconds]).toEqual(['/pair', 3])
    expect(Buffer.from(answer.data.secret, 'base64url')).toHaveLength(32)
    const [row] = await sql`select * from public.agent_pairings where code = ${answer.data.code.replace('-', '')}`
    expect(row!.secret_hash).toBe(sha256(answer.data.secret))
    expect(row!.status).toBe('waiting')
    expect(JSON.stringify(row)).not.toContain(answer.data.secret)
    expect(daysAhead(row!.expires_at) * 1440).toBeCloseTo(10, 0)
  })

  it('refuses an unknown field and names it', async () => {
    const answer = await read(await startRoute(request('pairings', { name: 'x' })))
    expect(answer).toMatchObject({ success: false, error: 'invalid', issues: [{ field: 'name' }] })
  })

  it('keeps the trimmed name of the machine and returns it to the check of the code', async () => {
    const member = await newCaller()
    const answer = await read(await startRoute(request('pairings', { device: `  ${'é'.repeat(100)}  ` })))
    expect(await answerPairing(member.id, answer.data.code, 'check')).toEqual({
      success: true,
      data: { status: 'waiting', device: 'é'.repeat(100) },
    })
    await sql`delete from public.agent_pairings where code = ${answer.data.code.replace('-', '')}`
  })

  it.each(['', '   ', 'a\nb', 'a\u202Eb', '\u3164', 'a\u115Fb', '\u2800', 'x'.repeat(101), 7, null])(
    'refuses the machine name %j',
    async (device) => {
      const address = newAddress()
      const response = await startRoute(request('pairings', { device }, { 'X-Forwarded-For': address }))
      expect(await read(response)).toMatchObject({ success: false, error: 'invalid', issues: [{ field: 'device' }] })
      expect(await sql`select id from public.agent_pairings where address_hash = ${sha256(address)}`).toHaveLength(0)
    },
  )

  it('refuses the 21st pairing of one address', async () => {
    const address = newAddress()
    await sql`insert into public.agent_pairings (code, secret_hash, address_hash, expires_at)
      select 'T' || n || ${address}, 'T' || n || ${address}, ${sha256(address)}, now() from generate_series(1, 19) n`
    expect((await start(address)).success).toBe(true)
    const answer = await start(address)
    expect(answer).toMatchObject({ success: false, error: 'daily_limit' })
    expect(answer.issues).toHaveLength(1)
  })

  // Rolled back, so a full installation never reaches another test.
  it('answers full once the installation holds 200 pairings in the hour', async () => {
    const rollback = new Error('rollback')
    await expect(
      sql.begin(async (tx) => {
        const mark = crypto.randomUUID()
        await tx`insert into public.agent_pairings (code, secret_hash, address_hash, expires_at)
          select n || ${mark}, n || ${mark}, n || ${mark}, now() from generate_series(1, 200) n`
        const [row] = await tx`select public.start_agent_pairing(${mark}, ${mark}, ${mark}) as answer`
        expect(row!.answer).toBe('full')
        throw rollback
      }),
    ).rejects.toBe(rollback)
  })
})

describe('confirming and collecting', () => {
  it('gives the tool a session of its own, once, with an end in 30 days and no email', async () => {
    const member = await newCaller()
    const pairing = await newPairing()
    expect(await collect(pairing.secret)).toEqual({ success: true, data: { status: 'waiting' } })
    // Case, spaces and the hyphen do not matter.
    const typed = ` ${pairing.code.toLowerCase().replace('-', ' ')} `
    expect(await answerPairing(member.id, typed, 'check')).toEqual({
      success: true,
      data: { status: 'waiting', device: null },
    })
    expect(await answerPairing(member.id, typed, 'confirm')).toEqual({
      success: true,
      data: { status: 'confirmed', device: null },
    })
    const answer = await collect(pairing.secret)
    expect(Object.keys(answer.data.session).sort()).toEqual(['accessToken', 'endsAt', 'expiresAt', 'refreshToken'])
    const tokens = answer.data.session
    expect(daysAhead(tokens.endsAt)).toBeCloseTo(30, 1)
    expect(daysAhead(await endOf(tokens.accessToken))).toBeCloseTo(30, 1)
    const browser = (await member.client.auth.getSession()).data.session!
    expect(sessionId(tokens.accessToken)).not.toBe(sessionId(browser.access_token))
    expect((await session(bearer(tokens.accessToken))).data.member.id).toBe(member.id)
    expect(await collect(pairing.secret)).toEqual(refused)
    const email = (await sql`select email from auth.users where id = ${member.id}`)[0]!.email as string
    const mail = await fetch(`${mailpit}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)
    expect((await mail.json()).messages).toEqual([])
  })

  it('tells the tool a decline and gives no session', async () => {
    const member = await newCaller()
    const pairing = await newPairing()
    expect(await answerPairing(member.id, pairing.code, 'decline')).toEqual({
      success: true,
      data: { status: 'declined', device: null },
    })
    expect(await collect(pairing.secret)).toEqual({ success: true, data: { status: 'declined' } })
    expect(await answerPairing(member.id, pairing.code, 'confirm')).toEqual(refused)
  })

  it('repeats the answer to its own member when the first reply was lost', async () => {
    const [member, other] = [await newCaller(), await newCaller()]
    const pairing = await newPairing()
    const confirmed = { success: true, data: { status: 'confirmed', device: null } }
    expect(await answerPairing(member.id, pairing.code, 'confirm')).toEqual(confirmed)
    expect(await answerPairing(member.id, pairing.code, 'confirm')).toEqual(confirmed)
    expect(await answerPairing(member.id, pairing.code, 'check')).toEqual(refused)
    expect(await answerPairing(other.id, pairing.code, 'confirm')).toEqual(refused)
    const declined = { success: true, data: { status: 'declined', device: null } }
    expect(await answerPairing(member.id, pairing.code, 'decline')).toEqual(declined)
    expect(await collect(pairing.secret)).toEqual({ success: true, data: { status: 'declined' } })
  })

  it('refuses a used code, an expired code and an unknown secret alike', async () => {
    const member = await newCaller()
    const used = await newPairing()
    await answerPairing(member.id, used.code, 'confirm')
    await collect(used.secret)
    const expired = await newPairing()
    await sql`update public.agent_pairings set expires_at = now() - interval '1 second'
      where secret_hash = ${sha256(expired.secret)}`
    expect(await answerPairing(member.id, used.code, 'confirm')).toEqual(refused)
    expect(await answerPairing(member.id, expired.code, 'confirm')).toEqual(refused)
    expect(await collect(expired.secret)).toEqual(refused)
    expect(await collect('unknown')).toEqual(refused)
  })

  it('lets one of two confirmations win', async () => {
    const [a, b] = [await newCaller(), await newCaller()]
    const pairing = await newPairing()
    const answers = await Promise.all([a, b].map((m) => answerPairing(m.id, pairing.code, 'confirm')))
    expect(answers.filter((answer) => answer.success)).toHaveLength(1)
  })

  it('refuses a code after five wrong entries, only to that member and only on that pairing', async () => {
    const [member, other] = [await newCaller(), await newCaller()]
    const pairing = await newPairing()
    for (let i = 0; i < 5; i++) expect(await answerPairing(member.id, 'BBBB-BBBB', 'check')).toEqual(refused)
    expect(await answerPairing(member.id, pairing.code, 'confirm')).toEqual(refused)
    const later = await newPairing()
    expect((await answerPairing(member.id, later.code, 'check')).success).toBe(true)
    expect((await answerPairing(other.id, pairing.code, 'confirm')).success).toBe(true)
  })

  it('refuses a suspended or removed member who enters a code', async () => {
    const pairing = await newPairing()
    for (const state of [{ status: 'suspended' as const }, { is_deleted: true }]) {
      const member = await newCaller(state)
      expect(await answerPairing(member.id, pairing.code, 'confirm')).toEqual({ success: false, error: 'forbidden' })
    }
    expect(await collect(pairing.secret)).toEqual({ success: true, data: { status: 'waiting' } })
  })

  it('creates no session for a member who is no longer active at collection', async () => {
    for (const state of [{ status: 'suspended' as const }, { is_deleted: true }]) {
      const member = await newCaller()
      const pairing = await newPairing()
      await answerPairing(member.id, pairing.code, 'confirm')
      await setMember(member.id, state)
      const before = await sql`select id from auth.sessions where user_id = ${member.id}`
      expect(await collect(pairing.secret)).toEqual({ success: false, error: 'forbidden' })
      expect(await sql`select id from auth.sessions where user_id = ${member.id}`).toHaveLength(before.length)
    }
  })
})

describe('GET /session', () => {
  it('names an admin and a member with their role and the version', async () => {
    for (const [isAdmin, role] of [
      [true, 'admin'],
      [false, 'member'],
    ] as const) {
      const member = await newCaller({ is_admin: isAdmin, display_name: `Name ${role}` })
      const tokens = await connect(member)
      expect(await session(bearer(tokens.accessToken))).toEqual({
        success: true,
        data: { member: { id: member.id, name: `Name ${role}`, role }, version: pkg.version },
      })
    }
  })

  it('refuses a suspended or removed member, a changed token, no token and a cookie alone', async () => {
    const member = await newCaller()
    const { accessToken } = await connect(member)
    const browser = (await member.client.auth.getSession()).data.session!
    const cookie = `sb-127-auth-token=base64-${Buffer.from(JSON.stringify(browser)).toString('base64url')}`
    const changed = accessToken.slice(0, -4) + (accessToken.endsWith('AAAA') ? 'BBBB' : 'AAAA')
    const unauthenticated = { success: false, error: 'unauthenticated' }
    for (const headers of [{}, { Cookie: cookie }, bearer(changed), bearer('garbage')])
      expect(await session(headers as Record<string, string>)).toEqual(unauthenticated)
    for (const state of [{ status: 'suspended' as const }, { status: 'active' as const, is_deleted: true }]) {
      await setMember(member.id, state)
      expect(await session(bearer(accessToken))).toEqual(unauthenticated)
    }
  })
})

describe('the tool session', () => {
  it('renews, moves its end 30 days ahead, and ends when the end has passed', async () => {
    const member = await newCaller()
    const tokens = await connect(member)
    await sql`update auth.sessions set not_after = now() + interval '1 day' where id = ${sessionId(tokens.accessToken)}`
    const renewed = (await renew(tokens.refreshToken)).data.session
    expect(renewed.refreshToken).not.toBe(tokens.refreshToken)
    expect(daysAhead(renewed.endsAt)).toBeCloseTo(30, 1)
    expect(daysAhead(await endOf(renewed.accessToken))).toBeCloseTo(30, 1)
    await sql`update auth.sessions set not_after = now() - interval '1 minute' where id = ${sessionId(tokens.accessToken)}`
    expect(await renew(renewed.refreshToken)).toEqual({ success: false, error: 'unauthenticated' })
    expect((await member.client.auth.refreshSession()).error).toBeNull()
  })

  it('ends the sign-in of a tool that holds a junk token', async () => {
    expect(await renew('junk')).toEqual({ success: false, error: 'unauthenticated' })
  })

  it('never renews a browser session', async () => {
    const member = await newCaller()
    const browser = (await member.client.auth.getSession()).data.session!
    expect(await renew(browser.refresh_token)).toEqual({ success: false, error: 'unauthenticated' })
    const [row] = await sql`select not_after from auth.sessions where id = ${sessionId(browser.access_token)}`
    expect(row!.not_after).toBeNull()
  })

  it('refuses the renewal of a suspended or removed member', async () => {
    for (const state of [{ status: 'suspended' as const }, { is_deleted: true }]) {
      const member = await newCaller()
      const tokens = await connect(member)
      await setMember(member.id, state)
      expect(await renew(tokens.refreshToken)).toEqual({ success: false, error: 'unauthenticated' })
    }
  })

  it('cannot renew after it signs out, and the browser stays signed in', async () => {
    const member = await newCaller()
    const tokens = await connect(member)
    const answer = await read(await endRoute(request('session/end', {}, bearer(tokens.accessToken))))
    expect(answer).toEqual({ success: true, data: {} })
    expect(await renew(tokens.refreshToken)).toEqual({ success: false, error: 'unauthenticated' })
    expect((await member.client.auth.refreshSession()).error).toBeNull()
  })

  it('still renews after the browser signs out', async () => {
    const member = await newCaller()
    const tokens = await connect(member)
    expect((await member.client.auth.signOut({ scope: 'local' })).error).toBeNull()
    expect((await renew(tokens.refreshToken)).success).toBe(true)
  })
})

describe('the pairing table', () => {
  it('holds no answered pairing without its member', async () => {
    const pairing = await newPairing()
    await expect(
      sql`update public.agent_pairings set status = 'confirmed' where secret_hash = ${sha256(pairing.secret)}`,
    ).rejects.toThrow('agent_pairings_member_answered')
  })
})

describe('the pairing functions', () => {
  it('can be called by the server only', async () => {
    const member = await newCaller()
    const anon = createClient(stack.url, stack.publishableKey)
    for (const client of [anon, member.client]) {
      for (const [name, args] of [
        ['start_agent_pairing', { p_code: 'x', p_secret_hash: 'x', p_address_hash: 'x' }],
        ['answer_agent_pairing', { p_member: member.id, p_code: 'x', p_answer: 'check' }],
        ['claim_agent_pairing', { p_secret_hash: 'x' }],
        ['set_agent_session_end', { p_session: member.id, p_end: new Date().toISOString(), p_first: true }],
      ] as const)
        expect((await client.rpc(name, args)).error?.code).toBe('42501')
      expect((await client.from('agent_pairings').select()).error?.code).toBe('42501')
    }
  })
})
