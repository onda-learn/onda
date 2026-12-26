import type postgres from 'postgres'
import { agents as registry, definitionHash, type AgentDefinition } from './definitions.ts'
import { declinedPart, type Topic } from './declined.ts'
import { callModel } from './gateway.ts'
import { journalOf } from './journal.ts'
import { LAST_STEP, ModelError, NOT_RUN, type ToolCall } from './model-types.ts'
import { asMember } from './member-sql.ts'
import { buildRequest, callsOf, historyOf, textOf } from './request.ts'
import { openRunStream } from './run-stream.ts'
import { FIRST_MEETING_SKILL, OPENING_SKILL } from './start-run.ts'
import { organizationTimeZone } from '../settings/time-zone.ts'
import { hashBody, readSkill } from './skills.ts'
import { exportRunSteps } from './telemetry.ts'
import { queueTidyUp } from './tidy-up.ts'
import { findDeclined, guardStream } from './term-check.ts'
import { modelTool, runTool, type Conversation, type ImageStep, type Member, type ToolOutcome } from './tool.ts'
import { LOAD_SKILL, tools, toolsOf, type ToolRegistry } from './tools.ts'

// Runs one agent run on the worker and records it. The worker's Postgres connection writes the run
// and its steps. No log line, error or step holds message text.
type Sql = postgres.Sql

// How often a running call proves it is alive and looks for a stop request.
const TICK_MS = 1000

export type RunOptions = {
  retryCount: number
  retryLimit: number
  agents?: Record<string, AgentDefinition>
  tools?: ToolRegistry
  tickMs?: number
  idleMs?: number
}

// Ends a run that has not ended. Returns whether this call ended it.
async function endRun(
  sql: postgres.Sql | postgres.TransactionSql,
  runId: string,
  status: 'completed' | 'failed' | 'cancelled',
  errorCode: string | null,
) {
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

type Stored = { run_id: string; role: string; content: unknown; context: unknown; created_at: Date }
const callPart = (c: ToolCall) => ({ type: 'tool-call', toolCallId: c.id, toolName: c.name, input: c.input })
const partsOf = (content: unknown): Record<string, unknown>[] =>
  Array.isArray(content) ? (content as Record<string, unknown>[]) : []

// The calls of the last assistant message that have no result yet. A retry finds them here and runs them: no
// finished call repeats, and no call is lost.
function pendingCalls(messages: Stored[]): ToolCall[] {
  const answered = new Set<unknown>()
  for (const m of messages.toReversed()) {
    if (m.role === 'tool') for (const p of partsOf(m.content)) answered.add(p.toolCallId)
    else if (m.role === 'assistant') return callsOf(m.content).filter((c) => !answered.has(c.id))
    else return []
  }
  return []
}

// The skills whose body is in the conversation, from the successful `load_skill` results.
const loadedSkills = (messages: Stored[]) =>
  new Set(
    messages
      .filter((m) => m.role === 'tool')
      .flatMap((m) => partsOf(m.content))
      .flatMap((p) => {
        const output = p.output as { type?: string; value?: { skill?: unknown } } | undefined
        return p.toolName === LOAD_SKILL && output?.type === 'json' && typeof output.value?.skill === 'string'
          ? [output.value.skill]
          : []
      }),
  )

// For each tool a skill names, the skills that name it. Such a tool is refused until one of them is loaded.
export function gatesOf(agent: AgentDefinition) {
  const gates = new Map<string, string[]>()
  for (const name of agent.skills)
    for (const tool of readSkill(name, agent.skillsDir).tools) gates.set(tool, [...(gates.get(tool) ?? []), name])
  return gates
}

// The member's live memories, newest first, read as the member. Read again before each model call, so a memory written or removed in this run counts.
const memoriesOf = (sql: Sql, memberId: string) =>
  asMember(
    sql,
    memberId,
    true,
    (tx) =>
      tx<
        { id: string; text: string }[]
      >`select id, body as text from public.companion_memories where member_id = ${memberId} and not is_deleted order by created_at desc, id`,
  )

// What the learner removed since the oldest message the model is sent, newest first, text only. Without it the model finds the
// removed fact again in that message and calls it remembered.
const removedOf = (sql: Sql, memberId: string, since: Date | undefined) =>
  since
    ? asMember(sql, memberId, true, async (tx) =>
        (await tx<{ body: string }[]>`select body from public.companion_removed_memories(${since}, 200)`).map(
          (r) => r.body,
        ),
      )
    : []

async function executeRun(sql: Sql, runId: string, opts: RunOptions) {
  const [run] =
    await sql`select conversation_id, member_id, agent_key, entry_skill, status, (select lesson_id from public.agent_conversations c where c.id = agent_runs.conversation_id) as lesson_id from public.agent_runs where id = ${runId}`
  // The queue delivers at least once, so a run that has ended can arrive again.
  if (!run || (run.status !== 'queued' && run.status !== 'running')) return
  const agent = (opts.agents ?? registry)[run.agent_key]
  if (!agent) return failRun(sql, runId, 'unknown_agent')
  const toolRegistry = opts.tools ?? tools

  const [claimed] = await sql`
    update public.agent_runs
    set status = 'running', started_at = coalesce(started_at, now()), heartbeat_at = now(), definition_hash = ${definitionHash(agent, toolRegistry)}
    where id = ${runId} and status in ('queued', 'running') returning cancel_requested_at`
  if (!claimed) return
  if (claimed.cancel_requested_at) {
    if (await endRun(sql, runId, 'cancelled', null)) await openRunStream(sql, runId, 0).end('cancelled', null)
    return
  }

  // Anyone can call the start function with any agent key and skill name, so the worker checks both before a model call.
  const [row] =
    await sql`select is_admin from public.members where id = ${run.member_id} and status = 'active' and not is_deleted`
  if (!row) return failRun(sql, runId, 'member_not_active')
  const member: Member = { id: run.member_id, isAdmin: row.is_admin }
  if (!agent.allow(member)) return failRun(sql, runId, 'agent_not_allowed')
  if (run.entry_skill && !agent.skills.includes(run.entry_skill)) return failRun(sql, runId, 'skill_not_listed')

  // The model's tool list and system text are built once, so every call of the run gets the same ones.
  // A run that no member message began (ADR-0033) only reads: the agent's own line must not write for the member.
  const selfStarted = run.entry_skill === OPENING_SKILL || run.entry_skill === FIRST_MEETING_SKILL
  const listed = toolsOf(agent, toolRegistry).filter((t) => t.allow(member) && (t.level === 'read' || !selfStarted))
  const modelTools = listed.map(modelTool)
  // An earlier write is sent again, an earlier read is not. A self-started run lists no write tool, and still sends the earlier ones.
  const writes = new Set(
    toolsOf(agent, toolRegistry)
      .filter((t) => t.level === 'write')
      .map((t) => t.key),
  )
  const gates = gatesOf(agent)
  const conversation = (): Conversation => {
    const context = messages.findLast((m) => m.role === 'user')?.context
    return {
      lessonId: run.lesson_id,
      context: context && typeof context === 'object' ? (context as Record<string, unknown>) : null,
    }
  }

  let [{ next: position }] =
    (await sql`select coalesce(max(position), 0) + 1 as next from public.agent_run_steps where run_id = ${runId}`) as [
      { next: number },
    ]
  const messages =
    (await sql`select run_id, role, content, context, created_at from public.agent_messages where conversation_id = ${run.conversation_id} order by seq`) as unknown as Stored[]
  const append = async (tx: postgres.Sql | postgres.TransactionSql, role: 'assistant' | 'tool', content: unknown[]) => {
    await tx`
      insert into public.agent_messages (id, conversation_id, member_id, run_id, role, content)
      values (gen_random_uuid(), ${run.conversation_id}, ${run.member_id}, ${runId}, ${role}, ${tx.json(content as never)})`
    messages.push({ run_id: runId, role, content, context: null, created_at: new Date() })
  }

  const stop = new AbortController()
  const tick = setInterval(() => {
    sql`update public.agent_runs set heartbeat_at = now() where id = ${runId} returning cancel_requested_at`
      .then(([row]) => row?.cancel_requested_at && stop.abort())
      .catch(() => {})
  }, opts.tickMs ?? TICK_MS)
  const stream = openRunStream(sql, runId, opts.retryCount)

  // A match ends the run with the topic's fixed reply, as a step, a message and a flag that commit with the rest.
  const flag = async (tx: postgres.Sql | postgres.TransactionSql, topic: Topic, at: number, language?: string) => {
    const now = new Date()
    await tx`
      insert into public.agent_run_steps (run_id, position, kind, verdict, topic, started_at, ended_at)
      values (${runId}, ${at}, 'term_check', 'flagged', ${topic}, ${now}, ${now})`
    await append(tx, 'assistant', [declinedPart(topic, language)])
    await tx`update public.agent_runs set is_flagged = true where id = ${runId}`
  }

  // The steps a call of this tool records: its own, and one for each model call it makes.
  const stepsOf = (name: string) => 1 + (listed.find((t) => t.key === name)?.extraSteps ?? 0)

  // One tool call is one step: the step and the result message commit together.
  const toolStep = async (call: ToolCall) => {
    const first = position
    const startedAt = new Date()
    const tool = listed.find((t) => t.key === call.name)
    const calls =
      tool?.maxCalls === undefined
        ? 0
        : (
            (await sql`select count(*)::int as n from public.agent_run_steps where run_id = ${runId} and key = ${call.name}`) as unknown as [
              { n: number },
            ]
          )[0].n
    const imageSteps: ImageStep[] = []
    const outcome: ToolOutcome = tool
      ? await runTool(tool, call.input, {
          sql,
          member,
          agent,
          conversation: conversation(),
          loaded: loadedSkills(historyOf(messages, writes)),
          gates,
          calls,
          imageSteps,
        })
      : { ok: false, code: 'unknown_tool', message: 'No such tool.' }
    const loaded =
      call.name === LOAD_SKILL && outcome.ok ? (outcome.value as { skill: string; instructions: string }) : null
    const output = outcome.ok
      ? { type: 'json', value: outcome.value }
      : { type: 'error-json', value: { error: outcome.code, message: outcome.message } }
    await sql.begin(async (tx) => {
      // A call to the image model is a model call of its own, before the tool step that made it (ADR-0036 decision 7).
      for (const image of imageSteps) {
        // react-doctor-disable-next-line react-doctor/async-await-in-loop -- each step takes the next position
        await tx`
          insert into public.agent_run_steps (run_id, position, kind, model_class, model, started_at, ended_at)
          values (${runId}, ${position}, 'model_call', 'image', ${image.model}, ${image.startedAt}, ${image.endedAt})`
        position++
      }
      // A tool the member cannot call is stored as `unknown`: the key holds no text of the model's.
      await tx`
        insert into public.agent_run_steps (run_id, position, kind, key, content_hash, error_code, started_at, ended_at)
        values (${runId}, ${position}, ${loaded ? 'skill_load' : 'tool_call'}, ${loaded ? loaded.skill : tool ? tool.key : 'unknown'}, ${loaded ? hashBody(loaded.instructions) : null}, ${outcome.ok ? null : outcome.code}, ${startedAt}, ${new Date()})`
      await append(tx, 'tool', [{ type: 'tool-result', toolCallId: call.id, toolName: call.name, output }])
    })
    exportRunSteps(sql, runId, first, position, { at: position, call, result: output.value })
    position++
  }

  try {
    // A listed message gets its fixed reply before any model call, and before any skill loads.
    const asked = messages.findLast((m) => m.run_id === runId && m.role === 'user')
    const blocked = asked ? findDeclined(textOf(asked.content)) : null
    if (blocked) {
      await sql.begin(async (tx) => {
        await flag(tx, blocked.topic, position, blocked.language)
        if (!(await endRun(tx, runId, 'completed', null))) throw new Error('the run ended elsewhere')
      })
      exportRunSteps(sql, runId, position, position)
      return await stream.end('completed', null)
    }
    for (;;) {
      if (stop.signal.aborted) {
        if (await endRun(sql, runId, 'cancelled', null)) await stream.end('cancelled', null)
        return
      }
      let pending = pendingCalls(messages)
      // The entry point named a skill: load it as a step of its own before the first model call.
      if (pending.length === 0 && run.entry_skill && !messages.some((m) => m.run_id === runId && m.role !== 'user')) {
        const entry = { id: `entry-${runId}`, name: LOAD_SKILL, input: { name: run.entry_skill } }
        await append(sql, 'assistant', [callPart(entry)])
        pending = [entry]
      }
      if (pending.length > 0) {
        // One message holds the result of each call that had no step left.
        const skip = (calls: ToolCall[]) =>
          append(
            sql,
            'tool',
            calls.map((call) => ({
              type: 'tool-result',
              toolCallId: call.id,
              toolName: call.name,
              output: { type: 'error-json', value: { error: 'step_limit', message: NOT_RUN } },
            })),
          )
        for (const [i, call] of pending.entries()) {
          // The last step is kept for the reply. A read with no step left runs nothing and records no step.
          if (position + stepsOf(call.name) <= agent.maxSteps) await toolStep(call)
          else if (writes.has(call.name)) {
            // A write that cannot run ends the run as failed: code, not the model, keeps a reply from claiming it.
            // Each call left gets its result first, so a later turn sends no call without one.
            await skip(pending.slice(i))
            return await failRun(sql, runId, 'step_limit')
          } else await skip([call])
        }
        continue
      }
      if (position > agent.maxSteps) return await failRun(sql, runId, 'step_limit')
      // No tool call from this step could run and still leave the last step, so the model is told to reply.
      const closing = position + 1 >= agent.maxSteps

      let reply, request
      // The reply is checked as it streams. A match stops the model call, and nothing more is sent.
      const halt = new AbortController()
      const guard = guardStream((text) => stream.push(text))
      try {
        request = buildRequest(
          agent,
          messages,
          modelTools,
          await memoriesOf(sql, member.id),
          await journalOf(sql, member.id, organizationTimeZone()),
          await removedOf(sql, member.id, historyOf(messages, writes)[0]?.created_at),
          writes,
        )
        // The notice ends the last message, where a model heeds it, and adds no message: some chat templates refuse a
        // member message after a tool result. The tools stay: without them a model can print a call as
        // text, and one that is forbidden to call can call anyway, which the SDK reports as an error.
        if (closing)
          request = {
            ...request,
            messages: request.messages.map((m, i, all) =>
              i === all.length - 1 ? { ...m, content: `${m.content}\n\n${LAST_STEP}` } : m,
            ),
          }
        reply = await callModel(request, {
          modelClass: agent.modelClass,
          maxOutputTokens: agent.maxOutputTokens,
          signal: AbortSignal.any([stop.signal, halt.signal]),
          onText: (text) => {
            guard.push(text)
            if (guard.topic()) halt.abort()
          },
          idleMs: opts.idleMs,
        })
        guard.end()
      } finally {
        stream.flush()
      }

      // The step, the reply and the end of the run commit together, so a retry never sees one without the others.
      const status = stop.signal.aborted ? 'cancelled' : reply.finish === 'length' ? 'failed' : 'completed'
      // A last step that replies ends the run: a read beside the reply could not run. A write that the notice
      // forbade, any call at the last step with no reply, and a silent last step fail the run. Their text is not
      // stored, so no reply says a change was made.
      const said = reply.text.trim() !== ''
      const writing = reply.toolCalls.some((call) => writes.has(call.name))
      const last = position >= agent.maxSteps
      const toolCalls = last && said && !writing ? [] : reply.toolCalls
      const matched = guard.topic()
      const lost =
        status === 'completed' &&
        !matched &&
        ((closing && writing) || (last && toolCalls.length > 0) || (closing && !said && toolCalls.length === 0))
      const more = status === 'completed' && !lost && toolCalls.length > 0
      const ended = lost ? 'failed' : status
      const code = lost ? 'step_limit' : status === 'failed' ? 'output_limit' : null
      const parts = [
        ...(reply.text ? [{ type: 'text', text: reply.text }] : []),
        ...(status === 'cancelled' ? [] : toolCalls.map(callPart)),
      ]
      await sql.begin(async (tx) => {
        await tx`
          insert into public.agent_run_steps (run_id, position, kind, model_class, model, input_tokens, output_tokens, cached_input_tokens, started_at, first_token_at, ended_at)
          values (${runId}, ${position}, 'model_call', ${agent.modelClass}, ${reply.model}, ${reply.inputTokens}, ${reply.outputTokens}, ${reply.cachedInputTokens}, ${reply.startedAt}, ${reply.firstTokenAt}, ${reply.endedAt})`
        // The reply that matched is never stored: the fixed reply takes its place.
        if (matched) await flag(tx, matched, position + 1)
        else if (status !== 'failed' && !lost && parts.length > 0) await append(tx, 'assistant', parts)
        if (!more && !(await endRun(tx, runId, ended, code))) throw new Error('the run ended elsewhere')
      })
      // A reply that matched is stored nowhere, so it is not exported either.
      exportRunSteps(sql, runId, position, matched ? position + 1 : position, {
        at: position,
        request,
        reply: matched ? null : reply,
      })
      position += matched ? 2 : 1
      // After the commit, so a reader who gets the end event finds the stored message.
      if (!more) return await stream.end(ended, code)
    }
  } finally {
    clearInterval(tick)
    stream.flush()
  }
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
  await queueTidy(sql, runId)
}

// The run has ended: its member's tidy-up starts 30 minutes from now, and moves later with each new run (ADR-0027). A failure
// to queue never fails the run.
async function queueTidy(sql: Sql, runId: string) {
  try {
    const [run] = await sql`select member_id, agent_key, entry_skill from public.agent_runs where id = ${runId}`
    // An opening line and a greeting hold nothing the learner said, so they move no tidy-up.
    if (run?.agent_key === 'may' && run.entry_skill !== OPENING_SKILL && run.entry_skill !== FIRST_MEETING_SKILL)
      await queueTidyUp(sql, run.member_id)
  } catch (error) {
    console.error(`tidy-up not queued run=${runId} error=${error instanceof Error ? error.name : 'unknown'}`)
  }
}
