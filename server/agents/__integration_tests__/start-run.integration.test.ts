import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { agentRun } from '@/server/jobs/registry'
import { startRun } from '@/server/agents/start-run'
import { startWorker } from '@/server/worker/worker'
import { newThread, startInput } from '@/tests/support/agents'
import {
  callers,
  draftLesson,
  newCaller,
  publish,
  service,
  setMember,
  share,
  type Callers,
} from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

const databaseUrl = localStack().dbUrl
const sql = postgres(databaseUrl, { max: 4 })
let c: Callers

beforeAll(async () => {
  vi.stubEnv('ONDA_MODEL_DIALOGUE', 'scripted')
  c = await callers()
  // The worker creates the queue; this one stops at once, so it takes no job.
  await (await startWorker([agentRun], { databaseUrl, instanceName: `it-${crypto.randomUUID()}` })).stop()
})
afterAll(async () => {
  vi.unstubAllEnvs()
  await sql.end()
})

const count = async (table: string, memberId: string) =>
  Number((await sql`select count(*) from ${sql(table)} where member_id = ${memberId}`)[0]!.count)
const totals = async (memberId: string) => ({
  messages: await count('agent_messages', memberId),
  conversations: await count('agent_conversations', memberId),
  runs: await count('agent_runs', memberId),
})

class Rollback extends Error {}

describe('starting a run', () => {
  it('stores the message, the conversation, the run as queued and its job together', async () => {
    const member = await newCaller()
    const messageId = crypto.randomUUID()
    const seen = await sql
      .begin(async (tx) => {
        await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: member.id, role: 'authenticated' })}, true)`
        await tx`set local role authenticated`
        const [started] =
          await tx`select public.start_agent_run(${messageId}, 'may', 'hello', 'hash', null, ${tx.json({ step: 'quiz' })}) as id`
        const id = started!.id
        await tx`reset role`
        const [run] =
          await tx`select status, member_id, agent_key, definition_hash, conversation_id from public.agent_runs where id = ${id}`
        const [message] =
          await tx`select role, content, context, run_id, conversation_id from public.agent_messages where id = ${messageId}`
        const [conversation] =
          await tx`select member_id, agent_key, lesson_id from public.agent_conversations where id = ${run!.conversation_id}`
        const [job] =
          await tx`select name, state, data, retry_limit, heartbeat_seconds, dead_letter from pgboss.job where data->>'runId' = ${id}`
        throw Object.assign(new Rollback(), { seen: { id, run, message, conversation, job } })
      })
      .catch((error) => {
        if (error instanceof Rollback) return (error as unknown as { seen: Record<string, unknown> }).seen
        throw error
      })

    expect(seen.run).toMatchObject({
      status: 'queued',
      member_id: member.id,
      agent_key: 'may',
      definition_hash: 'hash',
    })
    expect(seen.message).toMatchObject({
      role: 'user',
      content: [{ type: 'text', text: 'hello' }],
      context: { step: 'quiz' },
      run_id: seen.id,
    })
    expect(seen.conversation).toEqual({ member_id: member.id, agent_key: 'may', lesson_id: null })
    expect(seen.job).toEqual({
      name: 'agent-run',
      state: 'created',
      data: { runId: seen.id },
      retry_limit: 2,
      heartbeat_seconds: 30,
      dead_letter: 'agent-run-lost',
    })
    expect(await totals(member.id)).toEqual({ messages: 0, conversations: 0, runs: 0 })
  })

  it('returns the run id to the member, who reads the stored rows', async () => {
    const member = await newCaller()
    const messageId = crypto.randomUUID()
    const started = await startRun(
      member.client,
      startInput('hello there', { messageId, context: { step: 'video', position: 12 } }),
    )
    expect(started.success).toBe(true)
    const runId = started.success ? started.data.runId : ''
    const run = (
      await member.client.from('agent_runs').select('member_id, agent_key, conversation_id').eq('id', runId).single()
    ).data
    expect(run).toMatchObject({ member_id: member.id, agent_key: 'may' })
    const message = (
      await member.client.from('agent_messages').select('role, content, context, run_id').eq('id', messageId).single()
    ).data
    expect(message).toEqual({
      role: 'user',
      content: [{ type: 'text', text: 'hello there' }],
      context: { step: 'video', position: 12 },
      run_id: runId,
    })
    expect(await sql`select id from pgboss.job where data->>'runId' = ${runId}`).toHaveLength(1)
  })

  it('stores nothing, and no orphan job, when the job cannot be stored', async () => {
    const member = await newCaller()
    const failing = crypto.randomUUID()
    const name = `it_fail_enqueue_${failing.replaceAll('-', '')}`
    await sql.unsafe(`create function public.${name}() returns trigger language plpgsql as $$ begin
      if exists (select 1 from public.agent_messages m where m.run_id = (new.data->>'runId')::uuid and m.id = '${failing}') then raise exception 'enqueue failed on purpose'; end if;
      return new; end $$`)
    await sql.unsafe(
      `create trigger ${name} before insert on pgboss.job for each row execute function public.${name}()`,
    )
    try {
      const refused = await startRun(member.client, startInput('hello', { messageId: failing }))
      expect(refused).toEqual({ success: false, error: 'unavailable' })
      expect(await totals(member.id)).toEqual({ messages: 0, conversations: 0, runs: 0 })
      const orphans =
        await sql`select j.id from pgboss.job j where j.name = 'agent-run' and not exists (select 1 from public.agent_runs r where r.id = (j.data->>'runId')::uuid)`
      expect(orphans).toHaveLength(0)
      // The same member starts once the failure is gone.
      expect((await startRun(member.client, startInput('hello'))).success).toBe(true)
    } finally {
      await sql.unsafe(`drop trigger ${name} on pgboss.job`)
      await sql.unsafe(`drop function public.${name}()`)
    }
  })
})

describe('refusing a start', () => {
  it('returns the first run for the same message id and stores nothing more', async () => {
    const member = await newCaller()
    const messageId = crypto.randomUUID()
    const first = await startRun(member.client, startInput('hello', { messageId }))
    const again = await startRun(member.client, startInput('hello', { messageId }))
    const differentText = await startRun(member.client, startInput('other text', { messageId }))
    expect(first.success && again.success && differentText.success).toBe(true)
    expect(again).toEqual(first)
    expect(differentText).toEqual(first)
    expect(await totals(member.id)).toEqual({ messages: 1, conversations: 1, runs: 1 })
  })

  it('refuses a message of another member, and leaves the first member’s message alone', async () => {
    const owner = await newCaller()
    const intruder = await newCaller()
    const messageId = crypto.randomUUID()
    const first = await startRun(owner.client, startInput('mine', { messageId }))
    expect(await startRun(intruder.client, startInput('not yours', { messageId }))).toEqual({
      success: false,
      error: 'conflict',
    })
    expect(await totals(intruder.id)).toEqual({ messages: 0, conversations: 0, runs: 0 })
    expect(await startRun(owner.client, startInput('mine', { messageId }))).toEqual(first)
  })

  it('refuses a second run while the conversation has one, and allows one after it ends', async () => {
    const member = await newCaller()
    const active = await newThread(member.id, { conversation: { agent_key: 'may' }, run: { status: 'running' } })
    const before = await totals(member.id)
    expect(await startRun(member.client, startInput('again'))).toEqual({ success: false, error: 'conflict' })
    expect(await totals(member.id)).toEqual(before)
    await service
      .from('agent_runs')
      .update({ status: 'completed', finished_at: new Date().toISOString() })
      .eq('id', active.runId)
    expect((await startRun(member.client, startInput('again'))).success).toBe(true)
    expect((await totals(member.id)).messages).toBe(before.messages + 1)
  })

  it("refuses a lesson the member cannot read, and starts for one they can, an author's own draft included", async () => {
    const draft = await draftLesson({ created_by: c.admin.id })
    const shared = await draftLesson()
    await share(shared)
    const published = await draftLesson()
    await publish(published, c.admin.id)
    const deleted = await draftLesson()
    await publish(deleted, c.admin.id)
    await service.from('lessons').update({ is_deleted: true }).eq('id', deleted)
    const member = await newCaller()
    const before = await totals(member.id)
    for (const lessonId of [draft, shared, deleted, crypto.randomUUID()]) {
      expect(await startRun(member.client, startInput('hi', { lessonId }))).toEqual({
        success: false,
        error: 'not_found',
      })
    }
    expect(await totals(member.id)).toEqual(before)
    expect((await startRun(member.client, startInput('hi', { lessonId: published }))).success).toBe(true)
    expect((await member.client.rpc('accept_lesson_share', { p_lesson: shared })).error).toBeNull()
    expect((await startRun(member.client, startInput('hi', { lessonId: shared }))).success).toBe(true)
    expect((await startRun(c.admin.client, startInput('hi', { lessonId: draft }))).success).toBe(true)
    expect(await startRun(c.admin.client, startInput('hi', { lessonId: deleted }))).toEqual({
      success: false,
      error: 'not_found',
    })
  })

  it('refuses a suspended and a removed member, and starts for an active one', async () => {
    const member = await newCaller()
    const suspended = await newCaller()
    const removed = await newCaller()
    await setMember(suspended.id, { status: 'suspended' })
    await setMember(removed.id, { is_deleted: true })
    for (const who of [suspended, removed]) {
      expect(await startRun(who.client, startInput('hi'))).toEqual({ success: false, error: 'forbidden' })
      expect(await totals(who.id)).toEqual({ messages: 0, conversations: 0, runs: 0 })
    }
    expect((await startRun(member.client, startInput('hi'))).success).toBe(true)
  })

  it('refuses a message of no characters or over 4,000 even when the function is called directly', async () => {
    const member = await newCaller()
    const direct = (text: string) =>
      member.client.rpc('start_agent_run', {
        p_message_id: crypto.randomUUID(),
        p_agent_key: 'may',
        p_text: text,
        p_definition_hash: 'h',
      })
    expect((await direct('')).error?.code).toBe('ON003')
    expect((await direct('  ')).error?.code).toBe('ON003')
    expect((await direct('x'.repeat(4001))).error?.code).toBe('ON003')
    expect(await totals(member.id)).toEqual({ messages: 0, conversations: 0, runs: 0 })
    expect((await direct('x'.repeat(4000))).error).toBeNull()
  })

  it('takes no member id as an argument', async () => {
    const member = await newCaller()
    const { error } = await member.client.rpc('start_agent_run', {
      p_message_id: crypto.randomUUID(),
      p_agent_key: 'may',
      p_text: 'hi',
      p_definition_hash: 'h',
      p_member_id: c.admin.id,
    } as never)
    expect(error).not.toBeNull()
  })

  it('stores nothing and reports no_model when no model is configured', async () => {
    const member = await newCaller()
    vi.stubEnv('ONDA_MODEL_DIALOGUE', '')
    try {
      expect(await startRun(member.client, startInput('hi'))).toEqual({ success: false, error: 'no_model' })
    } finally {
      vi.stubEnv('ONDA_MODEL_DIALOGUE', 'scripted')
    }
    expect(await totals(member.id)).toEqual({ messages: 0, conversations: 0, runs: 0 })
    expect((await startRun(member.client, startInput('hi'))).success).toBe(true)
  })

  it('refuses a signed-out caller', async () => {
    expect(
      (
        await c.anon.client.rpc('start_agent_run', {
          p_message_id: crypto.randomUUID(),
          p_agent_key: 'may',
          p_text: 'hi',
          p_definition_hash: 'h',
        })
      ).error?.code,
    ).toBe('42501')
  })
})
