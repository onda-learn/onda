'use server'

import { codeRequestSchema } from '@/features/access/schemas'
import { requestCode } from '@/features/access/services/member-service'
import { releaseSignUp, signUpByEmail } from '@/server/privileged/signup-server'
import { fail, ok, type Result } from '@/server/result'
import { signInMethod } from '@/server/settings/sign-in-method'
import { createMemberClient } from '@/server/supabase/member-client'

// Public like sign-in: no session exists yet, and the domain list is the gate (ADR-0047).
export async function signUpAction(form: FormData): Promise<Result<null>> {
  const input = codeRequestSchema.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('invalid')
  const method = signInMethod()
  const signedUp = await signUpByEmail({ email: input.data.email, method })
  if (!signedUp.success) return signedUp
  // A throttled request already has its code on the way.
  if (method === 'password' || !signedUp.data.fresh) return ok(null)
  const sent = await requestCode(await createMemberClient(), input.data)
  if (!sent.success) await releaseSignUp(input.data.email)
  return sent
}
