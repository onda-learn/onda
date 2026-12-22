import type postgres from 'postgres'
import { agents as registry, definitionHash, type AgentDefinition } from './definitions.ts'
import { callModel } from './gateway.ts'
import { ModelError } from './model-types.ts'
import { buildRequest } from './request.ts'
import { openRunStream } from './run-stream.ts'

// Runs one agent run on the worker and records it. The worker's Postgres connection writes the run
// and its steps. No log line, error or step holds message text.
type Sql = postgres.Sql

// How often a running call proves it is alive and looks for a stop request.
const TICK_MS = 1000

export type RunOptions = { retryCount: number; retryLimit: number; agents?: Record<string, AgentDefinition>; tickMs?: number; idleMs?: number }

// Ends a run that has not ended. Returns whether this call ended it.
async function endRun(sql: postgres.Sql | postgres.TransactionSql, runId: string, status: 'completed' | 'failed' | 'cancelled', errorCode: string | null) {
  const rows = await sql`
    update public.agent_runs set status = ${status}, error_code = ${errorCode}, finished_at = now()
    where id = ${runId} and status in ('queued', 'running', 'waiting') returning id`
  return rows.length > 0
}

export async function failRun(sql: Sql, runId: string, code: string) {
  if (await endRun(sql, runId, 'failed', code)) {
    console.error(`agent run failed run=${runId} code=${code}`)
    await openRunStream(sql, runId, 0).end('failed', code)
  }
}

async function executeRun(sql: Sql, runId: string, opts: RunOptions) {
  const [run] = await sql`select conversation_id, member_id, agent_key, status from public.agent_runs where id = ${runId}`
  // The queue delivers at least once, so a run that has ended can arrive again.
  if (!run || (run.status !== 'queued' && run.status !== 'running')) return
  const agent = (opts.agents ?? registry)[run.agent_key]
  if (!agent) return failRun(sql, runId, 'unknown_agent')

  const [claimed] = await sql`
    update public.agent_runs
    set status = 'running', started_at = coalesce(started_at, now()), heartbeat_at = now(), definition_hash = ${definitionHash(agent)}
    where id = ${runId} and status in ('queued', 'running') returning cancel_requested_at`
  if (!claimed) return
  if (claimed.cancel_requested_at) {
    if (await endRun(sql, runId, 'cancelled', null)) await openRunStream(sql, runId, 0).end('cancelled', null)
    return
  }

  const [{ next }] = (await sql`select coalesce(max(position), 0) + 1 as next from public.agent_run_steps where run_id = ${runId}`) as [{ next: number }]
  if (next > agent.maxSteps) return failRun(sql, runId, 'step_limit')

  const stored = await sql`select role, content, context from public.agent_messages where conversation_id = ${run.conversation_id} order by seq`
  const stop = new AbortController()
  const tick = setInterval(() => {
    sql`update public.agent_runs set heartbeat_at = now() where id = ${runId} returning cancel_requested_at`
      .then(([row]) => row?.cancel_requested_at && stop.abort())
      .catch(() => {})
  }, opts.tickMs ?? TICK_MS)
  const stream = openRunStream(sql, runId, opts.retryCount)
  let reply
  try {
    const request = buildRequest(agent, stored.map((m) => ({ role: m.role, content: m.content, context: m.context })))
    reply = await callModel(request, { modelClass: 'dialogue', maxOutputTokens: agent.maxOutputTokens, signal: stop.signal, onText: stream.push, idleMs: opts.idleMs })
  } finally {
    clearInterval(tick)
    stream.flush()
  }

  // The step, the reply and the end of the run commit together, so a retry never sees one without the others.
  const status = stop.signal.aborted ? 'cancelled' : reply.finish === 'length' ? 'failed' : 'completed'
  await sql.begin(async (tx) => {
    await tx`
      insert into public.agent_run_steps (run_id, position, kind, model_class, model, input_tokens, output_tokens, cached_input_tokens, started_at, first_token_at, ended_at)
      values (${runId}, ${next}, 'model_call', 'dialogue', ${reply.model}, ${reply.inputTokens}, ${reply.outputTokens}, ${reply.cachedInputTokens}, ${reply.startedAt}, ${reply.firstTokenAt}, ${reply.endedAt})`
    if (status !== 'failed' && reply.text) {
      await tx`
        insert into public.agent_messages (id, conversation_id, member_id, run_id, role, content)
        values (gen_random_uuid(), ${run.conversation_id}, ${run.member_id}, ${runId}, 'assistant', ${tx.json([{ type: 'text', text: reply.text }])})`
    }
    if (!(await endRun(tx, runId, status, status === 'failed' ? 'output_limit' : null))) throw new Error('the run ended elsewhere')
  })
  // After the commit, so a reader who gets the end event finds the stored message.
  await stream.end(status, status === 'failed' ? 'output_limit' : null)
}

// A model error is retried to the job's limit, then ends the run. An error that a retry cannot fix ends it at once.
export async function runAgent(sql: Sql, runId: string, opts: RunOptions) {
  try {
    await executeRun(sql, runId, opts)
  } catch (error) {
    const permanent = error instanceof ModelError && !error.retryable
    if (!permanent && opts.retryCount < opts.retryLimit) throw error
    await failRun(sql, runId, error instanceof ModelError ? error.code : 'internal_error')
  }
}
