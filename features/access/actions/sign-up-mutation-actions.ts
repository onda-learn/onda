'use server'

import { codeRequestSchema } from '@/features/access/schemas'
import { requestCode } from '@/features/access/services/member-service'
import { signUpByEmail } from '@/server/privileged/signup-server'
import { fail, type Result } from '@/server/result'
import { signInMethod } from '@/server/settings/sign-in-method'
import { createMemberClient } from '@/server/supabase/member-client'

// Public like sign-in: no session exists yet, and the domain list is the gate (ADR-0047).
export async function signUpAction(form: FormData): Promise<Result<null>> {
  const input = codeRequestSchema.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('invalid')
  const method = signInMethod()
  const signedUp = await signUpByEmail({ email: input.data.email, method })
  if (!signedUp.success || method === 'password') return signedUp
  return requestCode(await createMemberClient(), input.data)
}
