import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { errorCode, newCaller, service, signedOut, type Caller } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

// Only the operator writes these rows, so the test writes them as `postgres`.
const sql = postgres(localStack().dbUrl, { max: 1 })
const domain = `it-${crypto.randomUUID()}.test`
let visitors: Caller[]
beforeAll(async () => {
  visitors = [await newCaller(), await newCaller({ is_admin: true }), signedOut()]
  await sql`insert into public.signup_domains (domain) values (${domain})`
})

// A listed domain opens sign-up, so this file leaves none behind.
afterAll(async () => {
  await sql`delete from public.signup_domains where domain = ${domain}`
  await sql.end()
})

describe('signup_domains', () => {
  it('lets the service role read and never write', async () => {
    expect((await service.from('signup_domains').select().eq('domain', domain)).data).toHaveLength(1)
    expect(await errorCode(service.from('signup_domains').insert({ domain: 'intruder.test' }))).toBe('42501')
    expect(await errorCode(service.from('signup_domains').delete().eq('domain', domain))).toBe('42501')
  })

  it('refuses every member and visitor reading or writing', async () => {
    for (const { client } of visitors) {
      expect(await errorCode(client.from('signup_domains').select())).toBe('42501')
      expect(await errorCode(client.from('signup_domains').insert({ domain: 'intruder.test' }))).toBe('42501')
      expect(await errorCode(client.from('signup_domains').delete().eq('domain', domain))).toBe('42501')
    }
  })

  it('accepts only a lower-case domain', async () => {
    for (const bad of ['Example.test', 'a@b.test', '', 'a b.test', 'a.test\n']) {
      await expect(sql`insert into public.signup_domains (domain) values (${bad})`).rejects.toMatchObject({
        code: '23514',
      })
    }
  })
})

describe('signup_requests', () => {
  it('lets the service role add, read and update, never delete', async () => {
    const email = `it-${crypto.randomUUID()}@${domain}`
    const requests = () => service.from('signup_requests')
    expect((await requests().insert({ email })).error).toBeNull()
    expect((await requests().update({ requested_at: new Date().toISOString() }).eq('email', email)).error).toBeNull()
    expect((await requests().select().eq('email', email)).data).toHaveLength(1)
    expect(await errorCode(requests().delete().eq('email', email))).toBe('42501')
  })

  it('refuses every member and visitor', async () => {
    for (const { client } of visitors) {
      expect(await errorCode(client.from('signup_requests').select())).toBe('42501')
      expect(await errorCode(client.from('signup_requests').insert({ email: 'a@b.test' }))).toBe('42501')
      expect(await errorCode(client.from('signup_requests').update({ email: 'a@b.test' }).eq('email', 'x'))).toBe(
        '42501',
      )
      expect(await errorCode(client.from('signup_requests').delete().eq('email', 'x'))).toBe('42501')
    }
  })
})
