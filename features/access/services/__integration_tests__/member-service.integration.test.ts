import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import {
  completeFirstRun,
  getMember,
  saveAvatar,
  saveLocale,
  setPassword,
  signIn,
  updateNames,
} from '@/features/access/services/member-service'
import { seed, seedAccounts } from '@/supabase/seed'
import { service, setMember, stored } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

const stack = localStack()
const fresh = () =>
  createClient(stack.url, stack.publishableKey, { auth: { persistSession: false, autoRefreshToken: false } })

// A new Auth user with a known password and an optional display name.
async function account(state: Parameters<typeof setMember>[1] & { display_name?: string } = {}) {
  const email = `it-${crypto.randomUUID()}@example.test`
  const password = `pw-${crypto.randomUUID()}`
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  const id = created.data.user.id
  if (Object.keys(state).length > 0) await setMember(id, state)
  return { id, email, password }
}

// Signs in through the service under test and returns the client that holds the session.
async function signedIn(a: { email: string; password: string }) {
  const client = fresh()
  const res = await signIn(client, a)
  expect(res.success).toBe(true)
  return client
}

const hasSession = async (client: ReturnType<typeof fresh>) => (await client.auth.getSession()).data.session !== null

describe('signIn', () => {
  it('opens a session for an active member and reports the first-run signal (E08-REQ-12.1, 13.1)', async () => {
    const named = await account({ display_name: 'Lan' })
    const unnamed = await account()
    const c1 = fresh()
    const c2 = fresh()
    expect(await signIn(c1, named)).toEqual({ success: true, data: { needsSetup: false } })
    expect(await signIn(c2, unnamed)).toEqual({ success: true, data: { needsSetup: true } })
    expect(await hasSession(c1)).toBe(true)
  })

  it('gives one error for a wrong password and for an unknown email, and no session (E08-REQ-12.2)', async () => {
    const a = await account()
    const c = fresh()
    const wrongPassword = await signIn(c, { email: a.email, password: 'not-the-password' })
    const unknownEmail = await signIn(c, { email: `nobody-${crypto.randomUUID()}@example.test`, password: 'x' })
    expect(wrongPassword).toEqual({ success: false, error: 'unauthenticated' })
    expect(unknownEmail).toEqual(wrongPassword)
    expect(await hasSession(c)).toBe(false)
  })

  it('signs a suspended member out and returns forbidden (E08-REQ-14.1)', async () => {
    const a = await account({ status: 'suspended' })
    const c = fresh()
    expect(await signIn(c, a)).toEqual({ success: false, error: 'forbidden' })
    expect(await hasSession(c)).toBe(false)
  })

  it('signs a removed member out and returns forbidden (E08-REQ-14.1)', async () => {
    const a = await account({ is_deleted: true })
    const c = fresh()
    expect(await signIn(c, a)).toEqual({ success: false, error: 'forbidden' })
    expect(await hasSession(c)).toBe(false)
  })
})

describe('an open session after the operator changes access (E08-REQ-15.1)', () => {
  for (const [name, change] of [
    ['suspension', { status: 'suspended' }],
    ['removal', { is_deleted: true }],
  ] as const) {
    it(`returns forbidden on the next read and write after ${name}`, async () => {
      const a = await account({ display_name: 'Lan' })
      const client = await signedIn(a)
      expect((await getMember(client, a.id)).success).toBe(true)

      await setMember(a.id, change)

      expect(await getMember(client, a.id)).toEqual({ success: false, error: 'forbidden' })
      expect(await saveLocale(client, a.id, 'en')).toEqual({ success: false, error: 'forbidden' })
      expect(await updateNames(client, a.id, { displayName: 'Changed', nickname: null })).toEqual({
        success: false,
        error: 'forbidden',
      })
      expect(await stored('members', { id: a.id })).toMatchObject({ display_name: 'Lan', locale: null })
    })
  }
})

describe('names and language', () => {
  it('saves display name, nickname and locale on the own row (E08-REQ-16.1, 16.3)', async () => {
    const a = await account({ display_name: 'Lan' })
    const client = await signedIn(a)
    expect((await updateNames(client, a.id, { displayName: 'Lan Anh', nickname: 'Lanny' })).success).toBe(true)
    expect((await saveLocale(client, a.id, 'en')).success).toBe(true)
    expect(await getMember(client, a.id)).toEqual({
      success: true,
      data: { display_name: 'Lan Anh', nickname: 'Lanny', locale: 'en', avatar: null },
    })
  })

  it('refuses a display name of 81 characters and leaves the row unchanged (E08-REQ-13.2)', async () => {
    const a = await account({ display_name: 'Lan' })
    const client = await signedIn(a)
    expect(await updateNames(client, a.id, { displayName: 'x'.repeat(81), nickname: null })).toEqual({
      success: false,
      error: 'invalid',
    })
    expect(await stored('members', { id: a.id })).toMatchObject({ display_name: 'Lan' })
  })

  it('refuses a member who sets a rights field (E08-REQ-16.3)', async () => {
    const a = await account({ display_name: 'Lan' })
    const client = await signedIn(a)
    const { error } = await client.from('members').update({ is_admin: true, status: 'active' }).eq('id', a.id)
    expect(error).not.toBeNull()
    expect(await stored('members', { id: a.id })).toMatchObject({ is_admin: false })
  })
})

describe('completeFirstRun', () => {
  it('sets the display name and a new password (E08-REQ-13.1)', async () => {
    const a = await account()
    const client = await signedIn(a)
    expect((await completeFirstRun(client, a.id, { displayName: 'Minh', password: 'a-new-password-1' })).success).toBe(
      true,
    )
    expect(await stored('members', { id: a.id })).toMatchObject({ display_name: 'Minh' })
    expect(await signIn(fresh(), { email: a.email, password: 'a-new-password-1' })).toEqual({
      success: true,
      data: { needsSetup: false },
    })
    expect(await signIn(fresh(), a)).toEqual({ success: false, error: 'unauthenticated' })
  })

  it('also writes the nickname and the avatar, after the password', async () => {
    const a = await account()
    const client = await signedIn(a)
    expect(
      (
        await completeFirstRun(client, a.id, {
          displayName: 'Minh',
          nickname: 'Min',
          avatar: 'turtle',
          password: 'a-new-password-1',
        })
      ).success,
    ).toBe(true)
    expect(await stored('members', { id: a.id })).toMatchObject({
      display_name: 'Minh',
      nickname: 'Min',
      avatar: 'turtle',
    })
  })

  it('tells a password equal to the current one apart from a weak one', async () => {
    const a = await account()
    const client = await signedIn(a)
    expect(await completeFirstRun(client, a.id, { displayName: 'Minh', password: a.password })).toEqual({
      success: false,
      error: 'conflict',
    })
    expect(await setPassword(client, a.id, { password: a.password })).toEqual({ success: false, error: 'conflict' })
    expect(await setPassword(client, a.id, { password: '123' })).toEqual({ success: false, error: 'invalid' })
  })

  it('keeps nickname and avatar unset when the password is refused', async () => {
    const a = await account()
    const client = await signedIn(a)
    expect(
      (
        await completeFirstRun(client, a.id, {
          displayName: 'Minh',
          nickname: 'Min',
          avatar: 'turtle',
          password: '123',
        })
      ).success,
    ).toBe(false)
    expect(await stored('members', { id: a.id })).toMatchObject({ display_name: null, nickname: null, avatar: null })
  })

  it('refuses a weak password and keeps the first-run state', async () => {
    const a = await account()
    const client = await signedIn(a)
    expect(await completeFirstRun(client, a.id, { displayName: 'Minh', password: '123' })).toEqual({
      success: false,
      error: 'invalid',
    })
    expect(await stored('members', { id: a.id })).toMatchObject({ display_name: null })
  })

  it('refuses a display name of 81 characters (E08-REQ-13.2)', async () => {
    const a = await account()
    const client = await signedIn(a)
    expect(await completeFirstRun(client, a.id, { displayName: 'x'.repeat(81), password: 'a-new-password-1' })).toEqual(
      { success: false, error: 'invalid' },
    )
    expect(await stored('members', { id: a.id })).toMatchObject({ display_name: null })
  })
})

describe('seed accounts (E08-REQ-17.1, 17.2)', () => {
  it('lets the admin and the named member sign in, and sends the third to first run', async () => {
    const ids = await seed()
    const admin = await signIn(fresh(), seedAccounts.admin)
    const member = await signIn(fresh(), seedAccounts.member)
    const firstRun = await signIn(fresh(), seedAccounts.firstRun)
    expect(admin).toEqual({ success: true, data: { needsSetup: false } })
    expect(member).toEqual({ success: true, data: { needsSetup: false } })
    expect(firstRun).toEqual({ success: true, data: { needsSetup: true } })
    expect(await stored('members', { id: ids.admin })).toMatchObject({
      is_admin: true,
      display_name: seedAccounts.admin.displayName,
    })
    expect(await stored('members', { id: ids.member })).toMatchObject({ is_admin: false })
  })
})

describe('saveAvatar', () => {
  it('saves a portrait on the own row and reads it back (E08-REQ-24.2)', async () => {
    const a = await account({ display_name: 'Lan' })
    const client = await signedIn(a)
    expect(await getMember(client, a.id)).toMatchObject({ success: true, data: { avatar: null } })
    expect(await saveAvatar(client, a.id, 'turtle')).toEqual({ success: true, data: null })
    expect(await getMember(client, a.id)).toMatchObject({ success: true, data: { avatar: 'turtle' } })
  })

  it("changes nothing on another member's row (E08-REQ-24.7)", async () => {
    const a = await account({ display_name: 'Lan' })
    const b = await account({ display_name: 'Mai' })
    expect(await saveAvatar(await signedIn(a), b.id, 'shark')).toEqual({ success: false, error: 'forbidden' })
    expect((await stored('members', { id: b.id }))?.avatar).toBeNull()
  })
})
