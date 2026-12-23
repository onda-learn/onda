import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { modelCall, newConversation, newRun, newThread, textParts } from '@/tests/support/agents'
import {
  callers,
  canRead,
  deleters,
  draftLesson,
  inserters,
  only,
  readers,
  service,
  updaters,
  type Callers,
  type Row,
} from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

let c: Callers
const sql = postgres(localStack().dbUrl, { max: 2 })
beforeAll(async () => {
  c = await callers()
})
afterAll(() => sql.end())

const code = async (table: string, row: Row) => (await service.from(table).insert(row)).error?.code ?? null

describe('agent tables: read', () => {
  it.each(['agent_conversations', 'agent_messages', 'agent_runs'] as const)(
    'lets only the owning member read their rows in %s',
    async (table) => {
      const mine = await newThread(c.member.id)
      const admins = await newThread(c.admin.id)
      const key = (t: typeof mine) =>
        ({
          agent_conversations: { id: t.conversationId },
          agent_messages: { id: t.messageId },
          agent_runs: { id: t.runId },
        })[table]
      expect(await readers(c, table, key(mine))).toEqual(only('member'))
      expect(await readers(c, table, key(admins))).toEqual(only('admin'))
    },
  )

  it('hides a suspended or removed member’s own rows from them', async () => {
    for (const who of [c.suspended, c.removed]) {
      const t = await newThread(who.id)
      expect(await canRead(who, 'agent_conversations', { id: t.conversationId })).toBe(false)
      expect(await canRead(who, 'agent_messages', { id: t.messageId })).toBe(false)
      expect(await canRead(who, 'agent_runs', { id: t.runId })).toBe(false)
    }
  })

  it('gives no API role a read of a step, and leaves the operator one', async () => {
    const t = await newThread(c.member.id)
    const id = (await service.from('agent_run_steps').insert(modelCall(t.runId, 1)).select('id').single()).data
      ?.id as string
    for (const caller of Object.values(c)) {
      const read = await caller.client.from('agent_run_steps').select().eq('id', id)
      expect(read.error?.code === '42501' || read.data?.length === 0).toBe(true)
    }
    expect(await sql`select id from public.agent_run_steps where id = ${id}`).toHaveLength(1)
  })
})

describe('agent tables: write', () => {
  const tables = {
    agent_conversations: async () => ({ id: await newConversation(c.member.id) }),
    agent_messages: async () => ({ id: (await newThread(c.member.id)).messageId }),
    agent_runs: async () => ({ id: (await newThread(c.member.id)).runId }),
    agent_run_steps: async () => ({
      id: (
        await service
          .from('agent_run_steps')
          .insert(modelCall((await newThread(c.member.id)).runId, 1))
          .select('id')
          .single()
      ).data!.id,
    }),
  }

  it.each(Object.keys(tables))('gives no caller an insert, update or delete right on %s', async (table) => {
    const make = tables[table as keyof typeof tables]
    const row = async () => {
      const t = await newThread(c.member.id)
      const base = { conversation_id: t.conversationId, member_id: c.member.id }
      const rows: Record<string, Row> = {
        agent_conversations: { id: crypto.randomUUID(), member_id: c.member.id, agent_key: 'x' },
        agent_messages: { id: crypto.randomUUID(), ...base, run_id: t.runId, role: 'user', content: textParts('hi') },
        agent_runs: { id: crypto.randomUUID(), ...base, agent_key: 'may', definition_hash: 'h' },
        agent_run_steps: { id: crypto.randomUUID(), ...modelCall(t.runId, 1) },
      }
      return { row: rows[table]!, key: { id: rows[table]!.id } }
    }
    expect(await inserters(c, table, row)).toEqual(only())
    expect(await updaters(c, table, async () => make(), { created_at: '2020-01-01T00:00:00+00:00' })).toEqual(only())
    expect(await deleters(c, table, async () => make())).toEqual(only())
  })

  it('lets the server insert what a member may not', async () => {
    const t = await newThread(c.member.id)
    expect(await code('agent_run_steps', modelCall(t.runId, 1))).toBeNull()
  })

  it('gives the server no delete right', async () => {
    const t = await newThread(c.member.id)
    for (const [table, key] of [
      ['agent_conversations', t.conversationId],
      ['agent_messages', t.messageId],
      ['agent_runs', t.runId],
    ] as const) {
      expect((await service.from(table).delete().eq('id', key)).error?.code).toBe('42501')
    }
  })
})

describe('agent_conversations: constraints', () => {
  it('stores one thread per member, agent and lesson', async () => {
    const lesson = await draftLesson()
    expect(
      await code('agent_conversations', { member_id: c.member.id, agent_key: 'may', lesson_id: lesson }),
    ).toBeNull()
    expect(await code('agent_conversations', { member_id: c.member.id, agent_key: 'may', lesson_id: lesson })).toBe(
      '23505',
    )
    expect(
      await code('agent_conversations', { member_id: c.member.id, agent_key: 'other', lesson_id: lesson }),
    ).toBeNull()
    expect(
      await code('agent_conversations', { member_id: c.member.id, agent_key: 'may', lesson_id: await draftLesson() }),
    ).toBeNull()
  })

  it('stores one thread without a lesson for each member and agent', async () => {
    const agent = `a-${crypto.randomUUID()}`
    expect(await code('agent_conversations', { member_id: c.member.id, agent_key: agent })).toBeNull()
    expect(await code('agent_conversations', { member_id: c.member.id, agent_key: agent })).toBe('23505')
    expect(await code('agent_conversations', { member_id: c.other.id, agent_key: agent })).toBeNull()
  })

  it('requires an existing lesson', async () => {
    expect(
      await code('agent_conversations', { member_id: c.member.id, agent_key: 'may', lesson_id: crypto.randomUUID() }),
    ).toBe('23503')
  })
})

describe('agent_runs: constraints', () => {
  const run = (conversationId: string, extra: Row = {}) => ({
    conversation_id: conversationId,
    member_id: c.member.id,
    agent_key: 'may',
    definition_hash: 'h',
    ...extra,
  })
  const now = () => new Date().toISOString()

  it.each(['queued', 'running', 'waiting'])(
    'refuses a second %s run in one conversation, and allows one after it ends',
    async (status) => {
      const conversation = await newConversation(c.member.id)
      const first = await newRun(c.member.id, conversation, status === 'queued' ? {} : { status })
      expect(await code('agent_runs', run(conversation))).toBe('23505')
      await service.from('agent_runs').update({ status: 'completed', finished_at: now() }).eq('id', first)
      expect(await code('agent_runs', run(conversation))).toBeNull()
    },
  )

  it('allows a run in each of two conversations', async () => {
    expect(await code('agent_runs', run(await newConversation(c.member.id)))).toBeNull()
    expect(await code('agent_runs', run(await newConversation(c.member.id)))).toBeNull()
  })

  it('accepts only the six statuses', async () => {
    expect(await code('agent_runs', run(await newConversation(c.member.id), { status: 'paused' }))).toBe('23514')
  })

  it('sets finished_at exactly when the run has ended', async () => {
    const conversation = async () => newConversation(c.member.id)
    expect(await code('agent_runs', run(await conversation(), { status: 'completed' }))).toBe('23514')
    expect(await code('agent_runs', run(await conversation(), { status: 'queued', finished_at: now() }))).toBe('23514')
    expect(await code('agent_runs', run(await conversation(), { status: 'completed', finished_at: now() }))).toBeNull()
    expect(await code('agent_runs', run(await conversation(), { status: 'cancelled', finished_at: now() }))).toBeNull()
  })

  it('sets error_code exactly when the run failed', async () => {
    const conversation = async () => newConversation(c.member.id)
    expect(await code('agent_runs', run(await conversation(), { status: 'failed', finished_at: now() }))).toBe('23514')
    expect(
      await code('agent_runs', run(await conversation(), { status: 'completed', finished_at: now(), error_code: 'x' })),
    ).toBe('23514')
    expect(
      await code('agent_runs', run(await conversation(), { status: 'failed', finished_at: now(), error_code: 'x' })),
    ).toBeNull()
  })

  it('requires the conversation to belong to the member', async () => {
    expect(await code('agent_runs', run(await newConversation(c.other.id)))).toBe('23503')
  })

  it('defaults to queued and unflagged', async () => {
    const id = await newRun(c.member.id, await newConversation(c.member.id))
    const { data } = await service.from('agent_runs').select('status, is_flagged').eq('id', id).single()
    expect(data).toEqual({ status: 'queued', is_flagged: false })
  })
})

describe('agent_messages: constraints', () => {
  let t: Awaited<ReturnType<typeof newThread>>
  beforeAll(async () => {
    t = await newThread(c.member.id)
  })
  const message = (extra: Row = {}): Row => ({
    id: crypto.randomUUID(),
    conversation_id: t.conversationId,
    member_id: c.member.id,
    run_id: t.runId,
    role: 'user',
    content: textParts('hi'),
    ...extra,
  })

  it('accepts a valid message, assigns a rising seq, and refuses a supplied seq', async () => {
    const [a, b] = [message(), message()]
    expect(await code('agent_messages', a)).toBeNull()
    expect(await code('agent_messages', b)).toBeNull()
    const rows = (
      await service
        .from('agent_messages')
        .select('id, seq')
        .in('id', [a.id as string, b.id as string])
    ).data!
    const seq = (id: unknown) => Number(rows.find((r) => r.id === id)!.seq)
    expect(seq(b.id)).toBeGreaterThan(seq(a.id))
    expect(await code('agent_messages', message({ seq: 1 }))).toBe('428C9')
  })

  it('refuses a repeated id', async () => {
    const m = message()
    expect(await code('agent_messages', m)).toBeNull()
    expect(await code('agent_messages', m)).toBe('23505')
  })

  it('accepts only user, assistant and tool roles', async () => {
    for (const role of ['user', 'assistant', 'tool']) expect(await code('agent_messages', message({ role }))).toBeNull()
    expect(await code('agent_messages', message({ role: 'system' }))).toBe('23514')
  })

  it('holds content as an array of at most 64 KiB', async () => {
    expect(await code('agent_messages', message({ content: { type: 'text' } }))).toBe('23514')
    expect(await code('agent_messages', message({ content: textParts('x'.repeat(65_536)) }))).toBe('23514')
    expect(await code('agent_messages', message({ content: textParts('x'.repeat(60_000)) }))).toBeNull()
  })

  it('holds context as an object of at most 1 KiB, on a user message only', async () => {
    expect(await code('agent_messages', message({ context: { step: 'quiz' } }))).toBeNull()
    expect(await code('agent_messages', message({ context: ['quiz'] }))).toBe('23514')
    expect(await code('agent_messages', message({ context: { step: 'x'.repeat(1100) } }))).toBe('23514')
    expect(await code('agent_messages', message({ role: 'assistant', context: { step: 'quiz' } }))).toBe('23514')
  })

  it('requires the conversation to belong to the member', async () => {
    expect(await code('agent_messages', message({ member_id: c.other.id }))).toBe('23503')
  })
})

describe('agent_run_steps: constraints', () => {
  let runId: string
  beforeAll(async () => {
    runId = (await newThread(c.member.id)).runId
  })
  let position = 0
  const step = (extra: Row = {}): Row => ({ ...modelCall(runId, ++position), ...extra })
  const bare = (kind: string, extra: Row = {}): Row => ({
    ...step({
      kind,
      model_class: null,
      model: null,
      input_tokens: null,
      output_tokens: null,
      cached_input_tokens: null,
    }),
    ...extra,
  })

  it('stores one step for each run and position, counted from 1', async () => {
    const s = step()
    expect(await code('agent_run_steps', s)).toBeNull()
    expect(await code('agent_run_steps', s)).toBe('23505')
    expect(await code('agent_run_steps', step({ position: 0 }))).toBe('23514')
  })

  it('stores one step for each effect key, and any number without one', async () => {
    const key = `e-${crypto.randomUUID()}`
    expect(await code('agent_run_steps', step({ effect_key: key }))).toBeNull()
    expect(await code('agent_run_steps', step({ effect_key: key }))).toBe('23505')
    expect(await code('agent_run_steps', step())).toBeNull()
    expect(await code('agent_run_steps', step())).toBeNull()
  })

  it('sets the class and the model exactly when the step is a model call', async () => {
    expect(await code('agent_run_steps', step({ model: null }))).toBe('23514')
    expect(await code('agent_run_steps', step({ model_class: null }))).toBe('23514')
    expect(await code('agent_run_steps', bare('tool_call', { key: 'k', model: 'm', model_class: 'dialogue' }))).toBe(
      '23514',
    )
    expect(await code('agent_run_steps', bare('tool_call', { key: 'k' }))).toBeNull()
  })

  it('sets key exactly when the step is a tool call or a skill load', async () => {
    expect(await code('agent_run_steps', bare('tool_call'))).toBe('23514')
    expect(await code('agent_run_steps', step({ key: 'k' }))).toBe('23514')
    expect(await code('agent_run_steps', bare('term_check', { key: 'k' }))).toBe('23514')
    expect(await code('agent_run_steps', bare('skill_load', { key: 's', content_hash: 'h' }))).toBeNull()
    expect(await code('agent_run_steps', bare('term_check'))).toBeNull()
  })

  it('sets content_hash exactly when the step is a skill load', async () => {
    expect(await code('agent_run_steps', bare('skill_load', { key: 's' }))).toBe('23514')
    expect(await code('agent_run_steps', step({ content_hash: 'h' }))).toBe('23514')
  })

  it('sets topic exactly when the verdict is flagged', async () => {
    expect(await code('agent_run_steps', bare('term_check', { verdict: 'flagged' }))).toBe('23514')
    expect(await code('agent_run_steps', bare('term_check', { verdict: 'clean', topic: 't' }))).toBe('23514')
    expect(await code('agent_run_steps', bare('term_check', { topic: 't' }))).toBe('23514')
    expect(await code('agent_run_steps', bare('term_check', { verdict: 'flagged', topic: 't' }))).toBeNull()
    expect(await code('agent_run_steps', bare('term_check', { verdict: 'clean' }))).toBeNull()
    expect(await code('agent_run_steps', bare('term_check', { verdict: 'maybe' }))).toBe('23514')
  })

  it('accepts only the four kinds', async () => {
    expect(await code('agent_run_steps', bare('thought'))).toBe('23514')
  })
})

describe('stop of a run: callers', () => {
  it('refuses a signed-out caller', async () => {
    expect((await c.anon.client.rpc('request_agent_run_stop', { p_run_id: crypto.randomUUID() })).error?.code).toBe(
      '42501',
    )
  })

  it('lets only the owner ask to stop a run', async () => {
    const t = await newThread(c.member.id)
    const stop = (who: Callers['member']) => who.client.rpc('request_agent_run_stop', { p_run_id: t.runId })
    for (const who of [c.admin, c.other, c.suspended, c.removed])
      expect((await stop(who)).error?.code).toBe(who === c.suspended || who === c.removed ? 'ON002' : 'ON007')
    expect(
      (await service.from('agent_runs').select('cancel_requested_at').eq('id', t.runId).single()).data
        ?.cancel_requested_at,
    ).toBeNull()
    expect((await stop(c.member)).error).toBeNull()
    expect(await canRead(c.member, 'agent_runs', { id: t.runId })).toBe(true)
    expect(
      (await c.member.client.from('agent_runs').select('cancel_requested_at').eq('id', t.runId).single()).data
        ?.cancel_requested_at,
    ).not.toBeNull()
  })
})
