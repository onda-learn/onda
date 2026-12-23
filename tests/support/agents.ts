import { startRun, type StartRunInput } from '@/server/agents/start-run'
import type { Script } from '@/server/agents/scripted-model'
import { insert, type Caller, type Row } from '@/tests/support/onda-db'

// Agent rows written through the service client, for tests that act through a member's session.
export type Thread = { conversationId: string; runId: string; messageId: string }

export const textParts = (text: string) => [{ type: 'text', text }]

// A fresh agent key keeps each fixture thread apart: a member has one thread per agent and lesson.
export const newConversation = async (memberId: string, extra: Row = {}) =>
  (await insert('agent_conversations', { member_id: memberId, agent_key: `t-${crypto.randomUUID()}`, ...extra }))
    .id as string

export const newRun = async (memberId: string, conversationId: string, extra: Row = {}) =>
  (
    await insert('agent_runs', {
      conversation_id: conversationId,
      member_id: memberId,
      agent_key: 'may',
      definition_hash: 'h',
      ...extra,
    })
  ).id as string

export async function newThread(
  memberId: string,
  extra: { conversation?: Row; run?: Row; text?: string } = {},
): Promise<Thread> {
  const conversationId = await newConversation(memberId, extra.conversation)
  const runId = await newRun(memberId, conversationId, extra.run)
  const messageId = crypto.randomUUID()
  await insert('agent_messages', {
    id: messageId,
    conversation_id: conversationId,
    member_id: memberId,
    run_id: runId,
    role: 'user',
    content: textParts(extra.text ?? 'hello'),
  })
  return { conversationId, runId, messageId }
}

export const modelCall = (runId: string, position: number, extra: Row = {}): Row => ({
  run_id: runId,
  position,
  kind: 'model_call',
  model_class: 'dialogue',
  model: 'scripted',
  input_tokens: 1,
  output_tokens: 1,
  cached_input_tokens: 0,
  started_at: new Date().toISOString(),
  ended_at: new Date().toISOString(),
  ...extra,
})

export async function waitFor<T>(read: () => Promise<T | undefined | false | null>, ms = 20_000): Promise<T> {
  const end = Date.now() + ms
  for (;;) {
    const value = await read()
    if (value) return value
    if (Date.now() > end) throw new Error('timed out')
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
}

export const isFinal = (status: string) => ['completed', 'failed', 'cancelled'].includes(status)

// The member reads their own run, as the app does.
export const runOf = async (who: Caller, runId: string) =>
  (await who.client.from('agent_runs').select().eq('id', runId).maybeSingle()).data

export const finalRun = (who: Caller, runId: string, ms?: number) =>
  waitFor(async () => {
    const run = await runOf(who, runId)
    return run && isFinal(run.status) ? run : undefined
  }, ms)

export const messagesOf = async (who: Caller, conversationId: string) =>
  (
    await who.client
      .from('agent_messages')
      .select('id, role, content, context, run_id')
      .eq('conversation_id', conversationId)
      .order('seq')
  ).data ?? []

// One member message that the scripted model reads as a script. The id keeps each script's state apart.
export const scriptText = (script: Script) => JSON.stringify({ ...script, id: crypto.randomUUID() })

export const startInput = (text: string, extra: Partial<StartRunInput> = {}): StartRunInput => ({
  messageId: crypto.randomUUID(),
  agentKey: 'may',
  lessonId: null,
  text,
  context: null,
  ...extra,
})

export async function startRunOk(who: Caller, text: string, extra: Partial<StartRunInput> = {}) {
  const started = await startRun(who.client, startInput(text, extra))
  if (!started.success) throw new Error(`startRun: ${started.error}`)
  return started.data.runId
}
