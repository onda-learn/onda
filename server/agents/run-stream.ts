import type postgres from 'postgres'
import { runTopic, type EndEvent, type TextBatch } from './run-channel.ts'

// Sends a run's text to its private Broadcast channel in small batches. The stream is a view of the
// run: a failed send is dropped, never retried, and never fails or delays the run. No log line holds text.
// At most about five sends a second, and one more whenever 500 characters wait.
export const FLUSH_MS = 200
export const FLUSH_CHARS = 500
// The end event is the last thing a run waits for, and never for longer than this.
const END_WAIT_MS = 2000

export async function broadcast(
  sql: postgres.Sql,
  runId: string,
  event: 'text' | 'end',
  payload: TextBatch | EndEvent,
) {
  // realtime.send writes to realtime.messages, and the Realtime service delivers it to the channel's subscribers.
  await sql`select realtime.send(${sql.json(payload)}, ${event}, ${runTopic(runId)}, true)`
}

export function openRunStream(sql: postgres.Sql, runId: string, attempt: number) {
  let buffer = ''
  let seq = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let chain: Promise<void> = Promise.resolve()
  let reported = false

  const send = (event: 'text' | 'end', payload: TextBatch | EndEvent) => {
    chain = chain
      .then(() => broadcast(sql, runId, event, payload))
      .catch(() => {
        if (!reported) console.error(`run stream send failed run=${runId}`)
        reported = true
      })
  }
  const flush = () => {
    clearTimeout(timer)
    timer = undefined
    if (!buffer) return
    send('text', { attempt, seq: seq++, text: buffer })
    buffer = ''
  }
  return {
    push(text: string) {
      buffer += text
      if (buffer.length >= FLUSH_CHARS) flush()
      else timer ??= setTimeout(flush, FLUSH_MS)
    },
    flush,
    async end(status: EndEvent['status'], errorCode: string | null) {
      flush()
      send('end', { status, errorCode })
      await Promise.race([chain, new Promise((resolve) => setTimeout(resolve, END_WAIT_MS).unref())])
    },
  }
}
