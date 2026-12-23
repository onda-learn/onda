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
  (Array.isArray(content) ? content : [])
    .map((part: { type?: string; text?: string }) => (part?.type === 'text' ? (part.text ?? '') : ''))
    .join('')

const contextOf = (value: unknown): MessageContext | null =>
  value && typeof value === 'object' && typeof (value as MessageContext).step === 'string'
    ? (value as MessageContext)
    : null

export async function getLessonConversation(
  client: Client,
  memberId: string,
  lessonId: string,
): Promise<Result<LoadedConversation>> {
  if (!z.uuid().safeParse(lessonId).success) return fail('not_found')
  return read(client, memberId, lessonId)
}

// The member's conversation with Mây about one of their drafts, read whole like a lesson's.
export async function getDraftConversation(
  client: Client,
  memberId: string,
  lessonId: string,
): Promise<Result<LoadedConversation>> {
  if (!z.uuid().safeParse(lessonId).success) return fail('not_found')
  return read(client, memberId, lessonId, 'author')
}

// The learner's one conversation that belongs to no lesson: the one they open from the home page, My Ocean, the review and the profile.
// It opens at its newest HOME_PAGE messages; older ones come with getOlderHomeMessages as the learner scrolls up. A lesson's
// conversation is read whole, because its card, its hint count and its quick choices come from every message.
export const HOME_PAGE = 30
export const getHomeConversation = (client: Client, memberId: string) => read(client, memberId, null)

type Row = { id: string; role: string; content: unknown; context: unknown; created_at: string; seq: number }

// An assistant message with no text and no topic only holds a tool call, which the learner never reads.
const toMessage = (m: Row): StoredMessage => {
  const declined = declinedTopic(m.content)
  const language = declinedLanguage(m.content)
  return {
    id: m.id,
    role: m.role as 'user' | 'assistant',
    text: partsText(m.content),
    context: contextOf(m.context),
    at: m.created_at,
    seq: m.seq,
    ...(declined ? { declined, ...(language ? { declinedLanguage: language } : {}) } : {}),
  }
}
const visible = (m: StoredMessage) => m.role === 'user' || m.text !== '' || !!m.declined

async function conversationOf(client: Client, memberId: string, lessonId: string | null, agentKey = 'may') {
  return client
    .from('agent_conversations')
    .select('id')
    .eq('member_id', memberId)
    .eq('agent_key', agentKey)
    .filter('lesson_id', lessonId === null ? 'is' : 'eq', lessonId)
    .maybeSingle()
}

// The newest `HOME_PAGE` rows before `before`, oldest first. One more row is read to know whether older ones exist.
async function homePage(client: Client, conversationId: string, before?: number) {
  const query = client
    .from('agent_messages')
    .select('id, role, content, context, created_at, seq')
    .eq('conversation_id', conversationId)
    .in('role', ['user', 'assistant'])
  const rows = await (before === undefined ? query : query.lt('seq', before))
    .order('seq', { ascending: false })
    .limit(HOME_PAGE + 1)
  if (rows.error) return { error: rows.error, messages: [], hasMore: false, oldest: null }
  const page = rows.data.slice(0, HOME_PAGE).reverse() as Row[]
  return {
    error: null,
    messages: page.map(toMessage).filter(visible),
    hasMore: rows.data.length > HOME_PAGE,
    oldest: page[0]?.seq ?? null,
  }
}

// The messages before `beforeSeq`, as far back as one page goes. A page of only tool calls shows nothing, so the read goes on.
export async function getOlderHomeMessages(
  client: Client,
  memberId: string,
  beforeSeq: number,
): Promise<Result<{ messages: StoredMessage[]; hasMore: boolean }>> {
  if (!Number.isSafeInteger(beforeSeq) || beforeSeq < 1) return fail('invalid')
  const conversation = await conversationOf(client, memberId, null)
  if (conversation.error) return unavailable('conversation', conversation.error)
  if (!conversation.data) return ok({ messages: [], hasMore: false })
  let cursor = beforeSeq
  for (let i = 0; i < 5; i++) {
    const page = await homePage(client, conversation.data.id, cursor)
    if (page.error) return unavailable('messages', page.error)
    if (page.messages.length > 0 || !page.hasMore) return ok({ messages: page.messages, hasMore: page.hasMore })
    cursor = page.oldest!
  }
  return ok({ messages: [], hasMore: true })
}

async function read(
  client: Client,
  memberId: string,
  lessonId: string | null,
  agentKey = 'may',
): Promise<Result<LoadedConversation>> {
  const empty = ok({ messages: [], activeRunId: null, failed: false })
  const conversation = await conversationOf(client, memberId, lessonId, agentKey)
  if (conversation.error) return unavailable('conversation', conversation.error)
  if (!conversation.data) return empty
  const conversationId = conversation.data.id

  // A lesson's conversation is read whole, and the home conversation by pages.
  const whole = async () => {
    const rows = await client
      .from('agent_messages')
      .select('id, role, content, context, created_at, seq')
      .eq('conversation_id', conversationId)
      .in('role', ['user', 'assistant'])
      .order('seq')
    return { error: rows.error, messages: ((rows.data ?? []) as Row[]).map(toMessage).filter(visible), hasMore: false }
  }
  const [page, runs] = await Promise.all([
    lessonId === null ? homePage(client, conversationId) : whole(),
    client
      .from('agent_runs')
      .select('id, status')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false })
      .limit(1),
  ])
  if (page.error) return unavailable('messages', page.error)
  if (runs.error) return unavailable('runs', runs.error)
  const latest = runs.data[0]
  return ok({
    messages: page.messages,
    activeRunId: latest && OPEN.includes(latest.status) ? latest.id : null,
    failed: latest?.status === 'failed',
    ...(page.hasMore ? { hasMore: true as const } : {}),
  })
}

// The raw error stays in the server log.
function unavailable(where: string, error: { code?: string; message: string }): Result<never> {
  console.error(`lesson-conversation ${where}: ${error.code ?? 'error'}: ${error.message}`)
  return fail('unavailable')
}
