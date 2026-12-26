'use server'

import { z } from 'zod'
import { requireSession } from '@/features/access/services/current-member'
import { requireActiveMember } from '@/server/auth/active-member'
import { answerPairing, type PairingAnswer } from '@/server/privileged/agent-pairing-server'
import { fail } from '@/server/result'

// Room for a code typed with spaces; the lookup behind normalises it.
const codeSchema = z.string().max(64)
const answerSchema = z.enum(['confirm', 'decline'])

async function answer(code: string, how: PairingAnswer) {
  const session = await requireSession()
  if (!session.success) return session
  const active = await requireActiveMember(session.data.client, session.data.memberId)
  if (!active.success) return active
  const input = codeSchema.safeParse(code)
  if (!input.success) return fail('invalid')
  return answerPairing(session.data.memberId, input.data, how)
}

export async function checkCodeAction(code: string) {
  return answer(code, 'check')
}

export async function answerCodeAction(code: string, how: 'confirm' | 'decline') {
  const input = answerSchema.safeParse(how)
  if (!input.success) return fail('invalid')
  return answer(code, input.data)
}
