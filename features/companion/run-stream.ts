import type { SupabaseClient } from '@supabase/supabase-js'
import { declinedLanguage, declinedTopic, type Topic } from '../../server/agents/declined.ts'
import { runTopic, type EndEvent, type TextBatch } from '../../server/agents/run-channel.ts'

// Follows one run for the browser: yields the reply as it is written, then the stored message.
// The stream is a view. After a reconnect or a late subscription the stored message is the answer.
export type RunText = { text: string; declined?: Topic; declinedLanguage?: string; ended: EndEvent | null }

// The text of the latest attempt, in order, up to the first gap. A repeated batch counts once.
export function joinBatches(batches: TextBatch[]): string {
  const attempt = Math.max(-1, ...batches.map((b) => b.attempt))
  const bySeq = new Map(batches.filter((b) => b.attempt === attempt).map((b) => [b.seq, b.text]))
  let text = ''
  for (let seq = 0; bySeq.has(seq); seq++) text += bySeq.get(seq)
  return text
}

async function stored(client: SupabaseClient, runId: string): Promise<RunText> {
  const [{ data: run }, { data: message }] = await Promise.all([
    client.from('agent_runs').select('status, error_code').eq('id', runId).maybeSingle(),
    // A run that called a tool wrote several assistant messages. The last one is the reply.
    client
      .from('agent_messages')
      .select('content')
      .eq('run_id', runId)
      .eq('role', 'assistant')
      .order('seq', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])
  const parts = Array.isArray(message?.content) ? (message.content as { type: string; text?: string }[]) : []
  const text = parts.map((part) => (part.type === 'text' ? (part.text ?? '') : '')).join('')
  const declined = declinedTopic(message?.content)
  const language = declinedLanguage(message?.content)
  const status = run?.status as EndEvent['status'] | undefined
  const ended =
    status === 'completed' || status === 'failed' || status === 'cancelled'
      ? { status, errorCode: (run?.error_code as string | null) ?? null }
      : null
  return { text, ...(declined ? { declined, ...(language ? { declinedLanguage: language } : {}) } : {}), ended }
}

export async function* followRun(client: SupabaseClient, runId: string, signal?: AbortSignal): AsyncGenerator<RunText> {
  const batches: TextBatch[] = []
  let wake: (() => void) | undefined
  let check = false
  let dirty = false
  const poke = () => {
    dirty = true
    wake?.()
  }
  await client.realtime.setAuth()
  const channel = client
    .channel(runTopic(runId), { config: { private: true } })
    .on('broadcast', { event: 'text' }, ({ payload }) => {
      batches.push(payload as TextBatch)
      poke()
    })
    .on('broadcast', { event: 'end' }, () => {
      check = true
      poke()
    })
  // Joining, and joining again after a drop, may miss batches or the end: look at the record.
  channel.subscribe((status) => {
    if (status !== 'SUBSCRIBED') return
    check = true
    poke()
  })
  signal?.addEventListener('abort', poke, { once: true })

  try {
    let yielded = ''
    for (;;) {
      if (signal?.aborted) return
      // Subscribed first, then read: nothing falls between.
      if (check) {
        check = false
        const record = await stored(client, runId)
        if (record.ended) return void (yield record)
      }
      const text = joinBatches(batches)
      if (text !== yielded) yield { text: (yielded = text), ended: null }
      if (!dirty) {
        await new Promise<void>((resolve) => {
          wake = resolve
        })
      }
      dirty = false
    }
  } finally {
    await client.removeChannel(channel)
  }
}
