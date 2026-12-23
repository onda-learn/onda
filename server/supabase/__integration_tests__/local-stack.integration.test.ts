import { createClient } from '@supabase/supabase-js'
import postgres from 'postgres'
import { describe, expect, it } from 'vitest'
import { localStack } from '@/tests/support/stack'

const stack = localStack()
const options = { auth: { persistSession: false, autoRefreshToken: false } }

describe('local Supabase stack', () => {
  it('signs a user in through the Supabase client, as the app does', async () => {
    const admin = createClient(stack.url, stack.secretKey, options)
    const email = `smoke-${crypto.randomUUID()}@example.test`
    const password = crypto.randomUUID()
    const created = await admin.auth.admin.createUser({ email, password, email_confirm: true })
    expect(created.error).toBeNull()

    const member = createClient(stack.url, stack.publishableKey, options)
    const signedIn = await member.auth.signInWithPassword({ email, password })
    expect(signedIn.error).toBeNull()
    const claims = await member.auth.getClaims()
    expect(claims.data?.claims.sub).toBe(created.data.user?.id)
  })

  it('refuses public signup', async () => {
    const anon = createClient(stack.url, stack.publishableKey, options)
    const res = await anon.auth.signUp({
      email: `x-${crypto.randomUUID()}@example.test`,
      password: crypto.randomUUID(),
    })
    expect(res.error).not.toBeNull()
  })

  it('connects directly to Postgres, as Studio does', async () => {
    const sql = postgres(stack.dbUrl, { max: 1 })
    try {
      const [row] = await sql`select 1 as ok`
      expect(row?.ok).toBe(1)
    } finally {
      await sql.end()
    }
  })
})
