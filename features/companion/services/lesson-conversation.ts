import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { LoadedConversation, MessageContext, StoredMessage } from '@/features/companion/conversation'
import { declinedLanguage, declinedTopic } from '@/server/agents/declined'
import { fail, ok, type Result } from '@/server/result'
import type { Database } from '@/server/supabase/database.types'

// The member's own conversation with Mây about one lesson. The member client reads it, so RLS lets no other member see a row.
type Client = SupabaseClient<Database>

const OPEN = ['queued', 'running', 'waiting']

const partsText = (content: unknown) =>
  (Array.isArray(content) ? content : []).map((part: { type?: string; text?: string }) => (part?.type === 'text' ? (part.text ?? '') : '')).join('')

const contextOf = (value: unknown): MessageContext | null =>
  value && typeof value === 'object' && typeof (value as MessageContext).step === 'string' ? (value as MessageContext) : null

export async function getLessonConversation(client: Client, memberId: string, lessonId: string): Promise<Result<LoadedConversation>> {
  if (!z.uuid().safeParse(lessonId).success) return fail('not_found')
  return read(client, memberId, lessonId)
}

// The learner's one conversation that belongs to no lesson: the one they open from the home page.
export const getHomeConversation = (client: Client, memberId: string) => read(client, memberId, null)

async function read(client: Client, memberId: string, lessonId: string | null): Promise<Result<LoadedConversation>> {
  const empty = ok({ messages: [], activeRunId: null, failed: false })
  const conversation = await client.from('agent_conversations').select('id').eq('member_id', memberId).eq('agent_key', 'may').filter('lesson_id', lessonId === null ? 'is' : 'eq', lessonId).maybeSingle()
  if (conversation.error) return unavailable('conversation', conversation.error)
  if (!conversation.data) return empty

  // ponytail: loads every message; page it when a thread grows past what a phone should hold.
  const [messages, runs] = await Promise.all([
    client.from('agent_messages').select('id, role, content, context').eq('conversation_id', conversation.data.id).in('role', ['user', 'assistant']).order('seq'),
    client.from('agent_runs').select('id, status').eq('conversation_id', conversation.data.id).order('created_at', { ascending: false }).limit(1),
  ])
  if (messages.error) return unavailable('messages', messages.error)
  if (runs.error) return unavailable('runs', runs.error)
  const latest = runs.data[0]
  return ok({
    // An assistant message with no text and no topic only holds a tool call, which the learner never reads.
    messages: messages.data
      .map((m): StoredMessage => {
        const declined = declinedTopic(m.content)
        const language = declinedLanguage(m.content)
        return { id: m.id, role: m.role as 'user' | 'assistant', text: partsText(m.content), context: contextOf(m.context), ...(declined ? { declined, ...(language ? { declinedLanguage: language } : {}) } : {}) }
      })
      .filter((m) => m.role === 'user' || m.text !== '' || m.declined),
    activeRunId: latest && OPEN.includes(latest.status) ? latest.id : null,
    failed: latest?.status === 'failed',
  })
}

// The raw error stays in the server log.
function unavailable(where: string, error: { code?: string; message: string }): Result<never> {
  console.error(`lesson-conversation ${where}: ${error.code ?? 'error'}: ${error.message}`)
  return fail('unavailable')
}
