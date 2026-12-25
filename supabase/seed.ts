import { createClient } from '@supabase/supabase-js'
import { localStack } from '../tests/support/stack.ts'
import { seedContent } from './seed-content.ts'
import { courses, lessons } from './seed-data/content.ts'

// Local development accounts. This password is for the local stack only; never reuse it anywhere else.
const LOCAL_PASSWORD = 'onda-local-only-1'

export const seedAccounts = {
  admin: { email: 'admin@example.test', password: LOCAL_PASSWORD, displayName: 'Admin Onda', isAdmin: true },
  member: { email: 'member@example.test', password: LOCAL_PASSWORD, displayName: 'Lan Nguyen', isAdmin: false },
  // No display name: the first sign-in sends this member to the set-password screen.
  firstRun: { email: 'first-run@example.test', password: LOCAL_PASSWORD, displayName: null, isAdmin: false },
} as const

type Id = { id: string }

// Creates the accounts through the Auth Admin API, or resets an existing one to its seeded state.
export async function seed(): Promise<Record<keyof typeof seedAccounts, string>> {
  const stack = localStack()
  const admin = createClient(stack.url, stack.secretKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const ids = {} as Record<keyof typeof seedAccounts, string>
  for (const [key, a] of Object.entries(seedAccounts) as [
    keyof typeof seedAccounts,
    (typeof seedAccounts)[keyof typeof seedAccounts],
  ][]) {
    const created = await admin.auth.admin.createUser({ email: a.email, password: a.password, email_confirm: true })
    let user: Id | null = created.data.user
    if (!user) {
      // The account exists from an earlier run: find it.
      // Test runs leave accounts behind, so it can sit past the first page.
      for (let page: number | null = 1; page && !user;) {
        const { data } = await admin.auth.admin.listUsers({ page, perPage: 1000 })
        user = data.users.find((u) => u.email === a.email) ?? null
        page = data.users.length === 1000 ? page + 1 : null
      }
      if (!user) throw new Error(`seed ${a.email}: ${created.error?.message}`)
      // Reset only a password that no longer works: a reset while a parallel test signs in fails that sign-in.
      const probe = createClient(stack.url, stack.secretKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
      if ((await probe.auth.signInWithPassword({ email: a.email, password: a.password })).error) {
        const reset = await admin.auth.admin.updateUserById(user.id, { password: a.password })
        if (reset.error) throw new Error(`seed ${a.email}: ${reset.error.message}`)
      }
    }
    const row = await admin
      .from('members')
      .update({
        display_name: a.displayName,
        nickname: null,
        locale: null,
        is_admin: a.isAdmin,
        status: 'active',
        is_deleted: false,
      })
      .eq('id', user.id)
    if (row.error) throw new Error(`seed ${a.email}: ${row.error.message}`)
    ids[key] = user.id
  }
  await seedContent(admin, ids.admin, { lessons, courses }, ids.member)
  return ids
}

if (import.meta.main) {
  await seed()
  console.log(
    `Seeded: ${Object.values(seedAccounts)
      .map((a) => a.email)
      .join(', ')}`,
  )
}
