import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { agents, definitionHash } from './definitions.ts'
import { isModelConfigured } from './gateway.ts'
import { locales } from '../i18n/resolve-locale.ts'
import { fail, ok, type ErrorCode, type Result } from '../result.ts'
import { sqlstates } from '../sqlstates.ts'
import type { Database } from '../supabase/database.types.ts'

// Starting and stopping a run as the signed-in member. The member id is never an argument: each
// Postgres function reads it from the session (ADR-0011 decision 4). Relative `.ts` imports only: the eval command runs this file under Node, which has no `@/` alias.
type Client = SupabaseClient<Database>

export const MAX_MESSAGE_CHARACTERS = 4000

const startSchema = z.strictObject({
  messageId: z.uuid(),
  agentKey: z.string().refine((key) => Object.hasOwn(agents, key)),
  lessonId: z.uuid().nullable(),
  // A skill the entry point loads before the first model call. The worker refuses a name the agent does not list.
  entrySkill: z.string().min(1).max(64).optional(),
  // Counted in characters, as the database counts them.
  text: z.string().refine((text) => text.trim() !== '' && Array.from(text).length <= MAX_MESSAGE_CHARACTERS),
  context: z
    .strictObject({
      step: z.enum(['video', 'slides', 'quiz', 'summary', 'home']),
      position: z.number().nonnegative().optional(),
      question_id: z.uuid().optional(),
      // The Video or Slides the learner is on, so a tool reads that one.
      activity_id: z.uuid().optional(),
      language: z.enum(locales).optional(),
      choice: z.string().max(100).optional(),
    })
    .nullable(),
})
export type StartRunInput = z.input<typeof startSchema>

const refusals: Record<string, ErrorCode> = {
  '42501': 'unauthenticated',
  '23514': 'invalid',
  [sqlstates.agentMemberNotActive]: 'forbidden',
  [sqlstates.agentMessageInvalid]: 'invalid',
  [sqlstates.agentLessonUnreadable]: 'not_found',
  [sqlstates.agentRunActive]: 'conflict',
  [sqlstates.agentRunNotFound]: 'not_found',
}

// The raw error stays in the server log. The caller gets a registry code only.
function refusal(where: string, error: { code?: string; message: string }): Result<never> {
  const code = refusals[error.code ?? '']
  if (code) return fail(code)
  console.error(`agent-runs ${where}: ${error.code ?? 'error'}: ${error.message}`)
  return fail('unavailable')
}

export async function startRun(client: Client, input: StartRunInput): Promise<Result<{ runId: string }>> {
  const parsed = startSchema.safeParse(input)
  if (!parsed.success) return fail('invalid')
  const { messageId, agentKey, lessonId, text, context, entrySkill } = parsed.data
  if (!isModelConfigured(undefined, agents[agentKey]!.modelClass)) return fail('no_model')
  const { data, error } = await client.rpc('start_agent_run', {
    p_message_id: messageId,
    p_agent_key: agentKey,
    p_text: text,
    p_definition_hash: definitionHash(agents[agentKey]!),
    p_lesson_id: lessonId ?? undefined,
    p_context: context ?? undefined,
    p_entry_skill: entrySkill,
  })
  return error ? refusal('start', error) : ok({ runId: data })
}

// Asks the worker to stop the member's own run. A run that has ended stays as it is.
export async function stopRun(client: Client, runId: string): Promise<Result<null>> {
  if (!z.uuid().safeParse(runId).success) return fail('invalid')
  const { error } = await client.rpc('request_agent_run_stop', { p_run_id: runId })
  return error ? refusal('stop', error) : ok(null)
}

// The skill that an opening run loads before its first model call. Its text holds what an opening line may and may not say.
export const OPENING_SKILL = 'open-conversation'

// Asks for Mây's opening line in the member's conversation that belongs to no lesson. The database decides whether one is
// due, under a lock, so two tabs start one run. It returns null when nothing is due: no message yet, a run is open, or the
// last message is from today in the organization's time zone.
export async function startOpener(client: Client, timeZone: string): Promise<Result<{ runId: string } | null>> {
  if (!isModelConfigured()) return fail('no_model')
  const { data, error } = await client.rpc('start_agent_opener', {
    p_agent_key: 'may',
    p_definition_hash: definitionHash(agents.may!),
    p_time_zone: timeZone,
    p_entry_skill: OPENING_SKILL,
  })
  if (error) return refusal('opener', error)
  return ok(data ? { runId: data } : null)
}

// The skill that the first meeting's greeting loads. Its text holds the two questions.
export const FIRST_MEETING_SKILL = 'first-meeting'

// Asks for Mây's greeting to a learner who is new: one with no conversation outside lessons. The database creates that
// conversation with the run, under its unique key, so two tabs start one run and a learner who skipped is never asked again.
// It returns null when the meeting is not due. With no model configured, nothing starts and no conversation is created.
export async function startFirstMeeting(client: Client): Promise<Result<{ runId: string } | null>> {
  if (!isModelConfigured()) return fail('no_model')
  const { data, error } = await client.rpc('start_first_meeting', {
    p_agent_key: 'may',
    p_definition_hash: definitionHash(agents.may!),
    p_entry_skill: FIRST_MEETING_SKILL,
  })
  if (error) return refusal('first meeting', error)
  return ok(data ? { runId: data } : null)
}
