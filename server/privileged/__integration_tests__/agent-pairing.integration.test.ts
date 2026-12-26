import { createHash } from 'node:crypto'
import postgres from 'postgres'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { answerPairing, collectPairing, endSession, startPairing } from '@/server/privileged/agent-pairing'
import { createServiceClient } from '@/server/privileged/service-client'
import { newCaller } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

vi.mock('server-only', () => ({}))
const local = localStack()
process.env.SUPABASE_URL = local.url
process.env.SUPABASE_PUBLISHABLE_KEY = local.publishableKey
process.env.SUPABASE_SECRET_KEY = local.secretKey

const sql = postgres(local.dbUrl, { max: 1 })
const address = `it-${crypto.randomUUID()}`
const broken = { data: null, error: { message: 'broken' } } as never

afterEach(() => vi.restoreAllMocks())
// The installation limit is shared by every run of the hour, so this file takes its rows back.
afterAll(async () => {
  await sql`delete from public.agent_pairings where address_hash = ${createHash('sha256').update(address).digest('hex')}`
  await sql.end()
})

describe('a collection that fails', () => {
  const sessionsOf = (id: string) => sql`select id from auth.sessions where user_id = ${id}`

  it.each(['link', 'end'])('leaves the pairing to the next poll when the %s step fails', async (step) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const service = createServiceClient()
    const member = await newCaller()
    const pairing = await startPairing(service, address)
    if (!pairing.success) throw new Error(pairing.error)
    await answerPairing(service, member.id, pairing.data.code, 'confirm')
    const before = await sessionsOf(member.id)

    if (step === 'link') vi.spyOn(service.auth.admin, 'generateLink').mockResolvedValueOnce(broken)
    else {
      const rpc = service.rpc.bind(service)
      vi.spyOn(service, 'rpc').mockImplementation(((name: 'set_agent_session_end', args: never) =>
        name === 'set_agent_session_end' ? Promise.resolve(broken) : rpc(name, args)) as never)
    }
    expect(await collectPairing(service, pairing.data.secret)).toEqual({ success: false, error: 'unavailable' })
    expect(await sessionsOf(member.id)).toHaveLength(before.length)

    vi.restoreAllMocks()
    expect(await collectPairing(service, pairing.data.secret)).toMatchObject({
      success: true,
      data: { status: 'connected' },
    })
    expect(await collectPairing(service, pairing.data.secret)).toEqual({ success: false, error: 'not_found' })
  })
})

// The app of the previous release runs against the new database during an upgrade.
it('starts for a caller that sends no name of the machine', async () => {
  const mark = createHash('sha256').update(address).digest('hex')
  const { data } = await createServiceClient().rpc('start_agent_pairing', {
    p_code: mark,
    p_secret_hash: mark,
    p_address_hash: mark,
  })
  expect(data).toBe('ok')
  const [row] = await sql`select device from public.agent_pairings where code = ${mark}`
  expect(row!.device).toBeNull()
  await sql`delete from public.agent_pairings where code = ${mark}`
})

it('ends a session that is already gone', async () => {
  const service = createServiceClient()
  const member = await newCaller()
  const token = (await member.client.auth.getSession()).data.session!.access_token
  expect(await endSession(service, token)).toEqual({ success: true, data: {} })
  expect(await endSession(service, token)).toEqual({ success: true, data: {} })
})
