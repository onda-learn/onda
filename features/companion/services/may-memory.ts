import type { SupabaseClient } from '@supabase/supabase-js'
import { isModelConfigured } from '@/server/agents/gateway'
import { fail, ok, type Result } from '@/server/result'
import type { Database } from '@/server/supabase/database.types'

type Client = SupabaseClient<Database>
export type MayMemory = {
  memories: { id: string; body: string }[]
  journal: { id: string; day: string; title: string; body: string }[]
}
export type MemoryKind = 'memory' | 'journal'

const TABLE = { memory: 'companion_memories', journal: 'companion_journal_entries' } as const
const removal = (memberId: string) => ({ is_deleted: true, deleted_at: new Date().toISOString(), deleted_by: memberId })

function unavailable(where: string, error: { code?: string; message: string }): Result<never> {
  console.error(`may-memory ${where}: ${error.code ?? 'error'}: ${error.message}`)
  return fail('unavailable')
}

// A journal read also returns removed rows and the `-` placeholders that hold the tidy-up's cursor, so both are filtered out.
export async function listMayMemory(client: Client, memberId: string): Promise<Result<MayMemory>> {
  const [memories, journal] = await Promise.all([
    client
      .from('companion_memories')
      .select('id, body')
      .eq('member_id', memberId)
      .eq('is_deleted', false)
      .order('created_at', { ascending: false })
      .order('id'),
    client
      .from('companion_journal_entries')
      .select('id, day, title, body')
      .eq('member_id', memberId)
      .eq('is_deleted', false)
      .neq('title', '-')
      .order('day', { ascending: false }),
  ])
  if (memories.error) return unavailable('listMayMemory', memories.error)
  if (journal.error) return unavailable('listMayMemory', journal.error)
  return ok({ memories: memories.data, journal: journal.data })
}

// Null where the section stays out: no model is configured, or the read failed.
export async function mayMemoryForProfile(client: Client, memberId: string): Promise<MayMemory | null> {
  if (!isModelConfigured()) return null
  const read = await listMayMemory(client, memberId)
  return read.success ? read.data : null
}

// A count, not RETURNING: a removed memory is no longer readable to its member, so the row cannot come back.
export async function removeMayMemory(
  client: Client,
  memberId: string,
  { kind, id }: { kind: MemoryKind; id: string },
): Promise<Result<null>> {
  const { error, count } = await client
    .from(TABLE[kind])
    .update(removal(memberId), { count: 'exact' })
    .eq('id', id)
    .eq('member_id', memberId)
    .eq('is_deleted', false)
  if (error) return unavailable('removeMayMemory', error)
  return count ? ok(null) : fail('not_found')
}

export async function removeAllMayMemory(client: Client, memberId: string): Promise<Result<null>> {
  const results = await Promise.all(
    Object.values(TABLE).map((table) =>
      client.from(table).update(removal(memberId)).eq('member_id', memberId).eq('is_deleted', false),
    ),
  )
  const failed = results.find((r) => r.error)
  return failed?.error ? unavailable('removeAllMayMemory', failed.error) : ok(null)
}
