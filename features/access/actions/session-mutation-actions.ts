'use server'

import { codeRequestSchema, codeSchema, signInSchema } from '@/features/access/schemas'
import { requestCode, signIn, signOut, verifyCode } from '@/features/access/services/member-service'
import { signInMethod } from '@/server/settings/sign-in-method'
import { fail, type Result } from '@/server/result'
import { createMemberClient } from '@/server/supabase/member-client'

// The installation signs in by password or by code, never both: the other method's actions refuse here, whatever the browser shows.
// Sign-in is the one action with no session to check: it creates the session.
export async function signInAction(form: FormData): Promise<Result<{ needsSetup: boolean }>> {
  if (signInMethod() !== 'password') return fail('invalid')
  const input = signInSchema.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('invalid')
  return signIn(await createMemberClient(), input.data)
}

export async function requestCodeAction(form: FormData): Promise<Result<null>> {
  if (signInMethod() !== 'otp') return fail('invalid')
  const input = codeRequestSchema.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('invalid')
  return requestCode(await createMemberClient(), input.data)
}

export async function verifyCodeAction(form: FormData): Promise<Result<{ needsSetup: boolean }>> {
  if (signInMethod() !== 'otp') return fail('invalid')
  const input = codeSchema.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('invalid')
  return verifyCode(await createMemberClient(), input.data)
}

export async function signOutAction(): Promise<Result<null>> {
  return signOut(await createMemberClient())
}
