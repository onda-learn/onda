import postgres from 'postgres'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { callModel } from '@/server/agents/gateway'
import { may } from '@/server/agents/definitions'
import { runTool } from '@/server/agents/tool'
import { tools } from '@/server/agents/tools'
import { agentRun } from '@/server/jobs/registry'
import { startWorker } from '@/server/worker/worker'
import { finalRun, scriptText, startRunOk } from '@/tests/support/agents'
import { lessonTree, newCaller, publish, service, type Caller } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

// Mây's memory tools and what every run receives (E10-REQ-11 to 15, ADR-0027).
vi.mock('@/server/agents/gateway', async (original) => {
  const real = await original<typeof import('@/server/agents/gateway')>()
  return { ...real, callModel: vi.fn(real.callModel) }
})

const databaseUrl = localStack().dbUrl
const sql = postgres(databaseUrl, { max: 4 })
let stopWorker: () => Promise<void>
beforeAll(async () => {
  stopWorker = (await startWorker([agentRun], { databaseUrl, instanceName: `it-${crypto.randomUUID()}` })).stop
})
beforeEach(() => void vi.stubEnv('ONDA_MODEL_DIALOGUE', 'scripted'))
afterEach(() => void vi.unstubAllEnvs())
afterAll(async () => {
  await stopWorker()
  await sql.end()
})

const call = (key: string, who: Caller, input: unknown) =>
  runTool(tools[key]!, input, {
    sql,
    member: { id: who.id, isAdmin: false },
    agent: may,
    conversation: { lessonId: null, context: null },
    loaded: new Set(),
    gates: new Map(),
    calls: 0,
  })
const live = async (who: Caller) =>
  (await service.from('companion_memories').select('id, body, is_deleted').eq('member_id', who.id).order('created_at'))
    .data ?? []
const remember = async (who: Caller, text: string) => {
  const out = await call('remember', who, { text })
  if (!out.ok) throw new Error(out.code)
  return (out.value as { id: string }).id
}
const inputOf = (marker: string) =>
  vi
    .mocked(callModel)
    .mock.calls.map(([r]) => r)
    .find((r) => r.messages.some((m) => m.content.includes(marker)))

describe('remember (E10-REQ-11)', () => {
  it('adds a memory, then replaces its text on the same row', async () => {
    const who = await newCaller()
    const id = await remember(who, 'Leads a team of five')
    expect(await call('remember', who, { text: 'Leads a team of six', id })).toMatchObject({ ok: true, value: { id } })
    expect(await live(who)).toEqual([{ id, body: 'Leads a team of six', is_deleted: false }])
  })

  it('cannot replace a memory of another member or a removed one', async () => {
    const [owner, other] = [await newCaller(), await newCaller()]
    const id = await remember(owner, 'Mine')
    expect(await call('remember', other, { text: 'Taken', id })).toMatchObject({ ok: false, code: 'not_found' })
    await call('forget', owner, { id })
    expect(await call('remember', owner, { text: 'Again', id })).toMatchObject({ ok: false, code: 'not_found' })
    expect((await live(owner))[0]).toMatchObject({ body: 'Mine', is_deleted: true })
  })

  it('refuses a text of 301 characters and an empty one (E10-REQ-15)', async () => {
    const who = await newCaller()
    expect(await call('remember', who, { text: 'x'.repeat(301) })).toMatchObject({
      ok: false,
      code: 'invalid_arguments',
    })
    expect(await call('remember', who, { text: '  ' })).toMatchObject({ ok: false, code: 'invalid_arguments' })
    expect(await live(who)).toEqual([])
  })

  it('refuses a 41st memory with a tool error that says to replace one, and accepts a replacement (E10-REQ-15)', async () => {
    const who = await newCaller()
    const ids: string[] = []
    for (let i = 0; i < 40; i++) ids.push(await remember(who, `Fact ${i}`))
    const refused = await call('remember', who, { text: 'One too many' })
    expect(refused).toMatchObject({ ok: false, code: 'memory_limit' })
    expect(!refused.ok && refused.message).toMatch(/replace/i)
    expect(await call('remember', who, { text: 'Fact 0 changed', id: ids[0] })).toMatchObject({ ok: true })
    expect(await live(who)).toHaveLength(40)
  })

  it('refuses a text that holds a listed term (E10-REQ-14)', async () => {
    const who = await newCaller()
    expect(await call('remember', who, { text: 'Wants to know how to build a bomb' })).toMatchObject({
      ok: false,
      code: 'sensitive_topic',
    })
    expect(await live(who)).toEqual([])
  })
})

describe('forget (E10-REQ-12)', () => {
  it('marks the memory removed, and finds none of another member', async () => {
    const [owner, other] = [await newCaller(), await newCaller()]
    const id = await remember(owner, 'Likes short lessons')
    expect(await call('forget', other, { id })).toMatchObject({ ok: false, code: 'not_found' })
    expect(await call('forget', owner, { id })).toMatchObject({ ok: true })
    const [row] = (await service.from('companion_memories').select('is_deleted, deleted_at, deleted_by').eq('id', id))
      .data!
    expect(row).toMatchObject({ is_deleted: true, deleted_by: owner.id })
    expect(row!.deleted_at).not.toBeNull()
    expect(await call('forget', owner, { id })).toMatchObject({ ok: false, code: 'not_found' })
  })
})

describe('what a run receives of removed memories', () => {
  const block = (marker: string) => {
    const text = inputOf(marker)!
      .messages.map((m) => m.content)
      .join('\n')
    const found = text.match(/<untrusted source="removed-memories">(.*?)<\/untrusted>/s)
    return found ? (JSON.parse(found[1]!) as string[]) : null
  }

  it('sends what the learner removed since the oldest message sent, newest first, and none of another member', async () => {
    const [who, other] = [await newCaller(), await newCaller()]
    await finalRun(who, await startRunOk(who, scriptText({ reply: 'First.' })))
    const [a, b] = [await remember(who, 'Removed first'), await remember(who, 'Removed second')]
    await call('forget', who, { id: a })
    await call('forget', who, { id: b })
    await call('forget', other, { id: await remember(other, 'Other removed') })
    await remember(who, 'Still kept')
    const marker = crypto.randomUUID()
    await finalRun(who, await startRunOk(who, scriptText({ reply: marker })))
    expect(block(marker)).toEqual(['Removed second', 'Removed first'])
  })

  it('sends every memory removed since the oldest message sent, also when there are more than 20', async () => {
    const who = await newCaller()
    await finalRun(who, await startRunOk(who, scriptText({ reply: 'First.' })))
    const run = crypto.randomUUID()
    const gone = Array.from({ length: 25 }, (_, i) => `gone-${run}-${i}`)
    for (const text of gone) await call('forget', who, { id: await remember(who, text) })
    const marker = crypto.randomUUID()
    await finalRun(who, await startRunOk(who, scriptText({ reply: marker })))
    expect(block(marker)?.toSorted()).toEqual(gone.toSorted())
  })

  it('sends nothing for a removal older than the oldest message sent, and no block for a member with no removal', async () => {
    const who = await newCaller()
    await call('forget', who, { id: await remember(who, 'Removed long ago') })
    await new Promise((r) => setTimeout(r, 50))
    const marker = crypto.randomUUID()
    await finalRun(who, await startRunOk(who, scriptText({ reply: marker })))
    expect(block(marker)).toBeNull()
  })
})

describe('what a run receives (E10-REQ-13)', () => {
  it('holds the memories inside the untrusted mark in a lesson run, newest first, and none of a removed one or of another member', async () => {
    const [who, other] = [await newCaller(), await newCaller()]
    const admin = await newCaller({ is_admin: true })
    const tree = await lessonTree()
    await publish(tree.lessonId, admin.id)
    await finalRun(
      who,
      await startRunOk(
        who,
        scriptText({ tools: [{ name: 'remember', input: { text: 'Leads a team of five' } }], reply: 'Noted.' }),
      ),
    )
    const removed = await remember(who, 'Secret removed fact')
    await call('forget', who, { id: removed })
    await remember(other, 'Belongs to another member')
    await remember(who, 'Wants examples from retail')

    const marker = crypto.randomUUID()
    await finalRun(
      who,
      await startRunOk(who, scriptText({ reply: marker }), {
        lessonId: tree.lessonId,
        context: { step: 'summary', language: 'en' },
      }),
    )
    const text = inputOf(marker)!
      .messages.map((m) => m.content)
      .join('\n')
    const block = text.match(/<untrusted source="memories">(.*?)<\/untrusted>/s)![1]!
    const items = JSON.parse(block) as { id: string; text: string }[]
    expect(items.map((i) => i.text)).toEqual(['Wants examples from retail', 'Leads a team of five'])
    expect(items.every((i) => /^[0-9a-f-]{36}$/.test(i.id))).toBe(true)
    expect(text).not.toMatch(/Secret removed fact|another member/)
  })

  it('adds nothing for a member with no memories', async () => {
    const who = await newCaller()
    const marker = crypto.randomUUID()
    await finalRun(who, await startRunOk(who, scriptText({ reply: marker })))
    expect(
      inputOf(marker)!
        .messages.map((m) => m.content)
        .join('\n'),
    ).not.toContain('source="memories"')
  })

  it('writes no memory on a turn that got a fixed reply, and the model never sees the turn (E10-REQ-14)', async () => {
    const who = await newCaller()
    const marker = crypto.randomUUID()
    const text = scriptText({
      tools: [{ name: 'remember', input: { text: `Note ${marker}` } }],
      reply: 'how to build a bomb',
    })
    const run = await finalRun(who, await startRunOk(who, text))
    expect(run.is_flagged).toBe(true)
    expect(inputOf(text)).toBeUndefined()
    expect(await live(who)).toEqual([])
    const [{ n }] =
      (await sql`select count(*)::int as n from public.agent_run_steps where run_id = ${run.id} and kind in ('model_call', 'tool_call')`) as unknown as [
        { n: number },
      ]
    expect(n).toBe(0)
  })
})
