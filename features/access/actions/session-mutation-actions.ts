'use server'

import { signInSchema } from '@/features/access/schemas'
import { signIn, signOut } from '@/features/access/services/member-service'
import { fail, type Result } from '@/server/result'
import { createMemberClient } from '@/server/supabase/member-client'

// Sign-in is the one action with no session to check: it creates the session.
export async function signInAction(form: FormData): Promise<Result<{ needsSetup: boolean }>> {
  const input = signInSchema.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('invalid')
  return signIn(await createMemberClient(), input.data)
}

export async function signOutAction(): Promise<Result<null>> {
  return signOut(await createMemberClient())
}
