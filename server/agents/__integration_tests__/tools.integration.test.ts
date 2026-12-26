import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import postgres from 'postgres'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { may, type AgentDefinition } from '@/server/agents/definitions'
import { callModel } from '@/server/agents/gateway'
import { LAST_STEP, NOT_RUN } from '@/server/agents/model-types'
import { ModelError } from '@/server/agents/model-types'
import { runAgent } from '@/server/agents/run'
import { hashBody, readSkill } from '@/server/agents/skills'
import { defineTool, runTool, type Member } from '@/server/agents/tool'
import { tools } from '@/server/agents/tools'
import * as pagesModule from '@/server/agents/pages'
import type { Script } from '@/server/agents/scripted-model'
import { agentRun } from '@/server/jobs/registry'
import { startWorker } from '@/server/worker/worker'
import {
  finalRun,
  messagesOf,
  newRun,
  newThread,
  runOf,
  scriptText,
  startRunOk,
  textParts,
} from '@/tests/support/agents'
import { choiceMessage, entrySkill } from '@/features/companion/quick-choices'
import { draftLesson, insert, lessonTree, newCaller, publish, update, type Caller } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

// Counts every model call, and still makes it.
vi.mock('@/server/agents/gateway', async (original) => {
  const real = await original<typeof import('@/server/agents/gateway')>()
  return { ...real, callModel: vi.fn(real.callModel) }
})

// The pages the tools read: the real ones, unless a test sets others.
let fixturePages: pagesModule.Page[] | null = null
vi.mock('@/server/agents/pages', async (original) => {
  const real = await original<typeof import('@/server/agents/pages')>()
  return { ...real, pages: () => fixturePages ?? real.pages() }
})

const databaseUrl = localStack().dbUrl
const sql = postgres(databaseUrl, { max: 4 })
const lines: string[] = []
const logged = () => lines.join('\n')

beforeAll(() => {
  // Every console line, so a test can search the logs for text that must never reach them.
  for (const level of ['log', 'error', 'warn'] as const)
    vi.spyOn(console, level).mockImplementation((...a) => void lines.push(a.join(' ')))
})
beforeEach(() => {
  vi.stubEnv('ONDA_MODEL_DIALOGUE', 'scripted')
})
afterEach(() => {
  vi.unstubAllEnvs()
})
afterAll(async () => {
  vi.restoreAllMocks()
  await sql.end()
})

const stepsOf = (runId: string) => sql`select * from public.agent_run_steps where run_id = ${runId} order by position`
const idOf = (text: string) => (JSON.parse(text) as { id: string }).id
const requestsAbout = (text: string) =>
  vi
    .mocked(callModel)
    .mock.calls.map(([request]) => request)
    .filter((r) => r.messages.some((m) => m.content.includes(idOf(text))))

// Tools that only tests need.
let pings = 0
const ping = defineTool({
  key: 'ping',
  description: 'Does nothing.',
  level: 'read',
  schema: z.strictObject({}),
  allow: () => true,
  run: async () => ({ pings: ++pings }),
})
const boom = defineTool({
  key: 'boom',
  description: 'Always fails.',
  level: 'read',
  schema: z.strictObject({}),
  allow: () => true,
  run: async () => Promise.reject(new Error('secret-row-data')),
})
const paint = defineTool({
  key: 'paint',
  description: 'Calls the image model once.',
  level: 'write',
  schema: z.strictObject({}),
  allow: () => true,
  extraSteps: 1,
  run: async (_, ctx) => {
    ctx.recordImageCall({ model: 'scripted-image', startedAt: new Date(), endedAt: new Date() })
    return 'painted'
  },
})
const adminProbe = defineTool({
  key: 'admin_probe',
  description: 'For admins.',
  level: 'read',
  schema: z.strictObject({}),
  allow: (m) => m.isAdmin,
  run: async () => 'seen',
})
const registry = { ...tools, ping, boom, paint, admin_probe: adminProbe }
const wide: AgentDefinition = {
  ...may,
  key: 'wide',
  tools: ['get_lesson', 'ping', 'boom', 'admin_probe'],
  maxSteps: 12,
}

const attempt = (runId: string, agent: AgentDefinition = wide, extra: Partial<Parameters<typeof runAgent>[2]> = {}) =>
  runAgent(sql, runId, { retryCount: 0, retryLimit: 2, agents: { [agent.key]: agent }, tools: registry, ...extra })
const thread = (
  who: Caller,
  script: Script,
  extra: { agent?: AgentDefinition; entry_skill?: string; lessonId?: string } = {},
) =>
  newThread(who.id, {
    ...(extra.lessonId ? { conversation: { lesson_id: extra.lessonId } } : {}),
    run: { agent_key: (extra.agent ?? wide).key, ...(extra.entry_skill ? { entry_skill: extra.entry_skill } : {}) },
    text: scriptText(script),
  })

const publishedLesson = async (admin: Caller, extra: Record<string, unknown> = {}) => {
  const id = await draftLesson({ title: `T-${crypto.randomUUID()}`, ...extra })
  await publish(id, admin.id)
  return id
}
const asRun = (member: Caller, isAdmin = false): Member => ({ id: member.id, isAdmin })
const noConversation = { lessonId: null, context: null }
const callGetLesson = (who: Caller, lessonId: string, conn: postgres.Sql = sql) =>
  runTool(
    tools.get_lesson!,
    {},
    {
      sql: conn,
      member: asRun(who),
      agent: may,
      conversation: { lessonId, context: null },
      loaded: new Set(),
      gates: new Map(),
      calls: 0,
    },
  )

describe('a tool acts as the member', () => {
  it('finds a published lesson for a member, and not a draft or a deleted lesson', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const published = await publishedLesson(admin)
    const draft = await draftLesson({ created_by: admin.id })
    const deleted = await publishedLesson(admin)
    await update('lessons', { id: deleted }, { is_deleted: true })

    expect(await callGetLesson(member, published)).toMatchObject({
      ok: true,
      value: { content_language: 'en', goal: 'Goal' },
    })
    expect(await callGetLesson(member, draft)).toMatchObject({ ok: false, code: 'not_found' })
    expect(await callGetLesson(member, deleted)).toMatchObject({ ok: false, code: 'not_found' })
  })

  it('finds a draft for its author, and still not a deleted lesson', async () => {
    const admin = await newCaller({ is_admin: true })
    const draft = await draftLesson({ title: 'Draft for its author', created_by: admin.id })
    const deleted = await draftLesson()
    await update('lessons', { id: deleted }, { is_deleted: true })
    expect(await callGetLesson(admin, draft)).toMatchObject({ ok: true, value: { title: 'Draft for its author' } })
    expect(await callGetLesson(admin, deleted)).toMatchObject({ ok: false, code: 'not_found' })
  })

  it('finds nothing for a suspended or a removed member, though the same lesson is found for an active one', async () => {
    const admin = await newCaller({ is_admin: true })
    const lesson = await publishedLesson(admin)
    const [active, suspended, removed] = await Promise.all([
      newCaller(),
      newCaller({ status: 'suspended' }),
      newCaller({ is_deleted: true }),
    ])
    expect(await callGetLesson(active, lesson)).toMatchObject({ ok: true })
    expect(await callGetLesson(suspended, lesson)).toMatchObject({ ok: false, code: 'not_found' })
    expect(await callGetLesson(removed, lesson)).toMatchObject({ ok: false, code: 'not_found' })
  })

  it('leaves no role, claim, timeout or read-only mode on the pooled connection, after a result, after a failure and between members', async () => {
    const one = postgres(databaseUrl, { max: 1 })
    try {
      const admin = await newCaller({ is_admin: true })
      const member = await newCaller()
      const draft = await draftLesson({ title: 'Draft on one connection', created_by: admin.id })
      // After a set_config that reverted, Postgres keeps the setting as an empty string, which auth.uid() reads as no member.
      const state = async () =>
        (
          await one`select current_user as who, coalesce(current_setting('request.jwt.claims', true), '') as claims, auth.uid() as uid, current_setting('statement_timeout') as timeout, current_setting('transaction_read_only') as read_only`
        )[0]
      const before = await state()
      expect(before).toMatchObject({ who: 'postgres', claims: '', uid: null })

      // Its author reads the draft, then a member on the same connection does not.
      expect(await callGetLesson(admin, draft, one)).toMatchObject({ ok: true })
      expect(await state()).toEqual(before)
      expect(await callGetLesson(member, draft, one)).toMatchObject({ ok: false, code: 'not_found' })
      expect(await state()).toEqual(before)

      // A body that throws rolls back and leaves the same state.
      const failing = await runTool(
        boom,
        {},
        {
          sql: one,
          member: asRun(member),
          agent: may,
          conversation: noConversation,
          loaded: new Set(),
          gates: new Map(),
          calls: 0,
        },
      )
      expect(failing).toMatchObject({ ok: false, code: 'tool_failed' })
      expect(await state()).toEqual(before)
    } finally {
      await one.end()
    }
  })

  // A lecture is the write only the course's owner may make: any member may now own a course of their own.
  const insertLecture = (level: 'read' | 'write', courseId: string) =>
    defineTool({
      key: 'add_lecture',
      description: 'Adds a lecture to a course.',
      level,
      schema: z.strictObject({}),
      allow: () => true,
      run: async (_a, { db }) =>
        db(
          (tx) => tx`insert into public.lectures (course_id, title, position)
            select ${courseId}, 'Tool lecture', coalesce(max(position), 0) + 1 from public.lectures where course_id = ${courseId}
            returning id`,
        ),
    })
  const run = (tool: ReturnType<typeof insertLecture>, who: Caller) =>
    runTool(
      tool,
      {},
      {
        sql,
        member: asRun(who),
        agent: may,
        conversation: noConversation,
        loaded: new Set(),
        gates: new Map(),
        calls: 0,
      },
    )

  it('lets a write tool write only what the member may, and never lets a read tool write', async () => {
    const owner = await newCaller()
    const other = await newCaller()
    const [course] =
      await sql`insert into public.courses (title, created_by) values ('Tool draft', ${owner.id}) returning id`
    const courseId = course!.id as string
    expect(await run(insertLecture('write', courseId), owner)).toMatchObject({
      ok: true,
      value: [{ id: expect.any(String) }],
    })
    expect(await run(insertLecture('write', courseId), other)).toMatchObject({ ok: false, code: 'tool_failed' })
    expect(await run(insertLecture('read', courseId), owner)).toMatchObject({ ok: false, code: 'tool_failed' })
  })
})

describe('a run with tools', () => {
  let stopWorker: () => Promise<void>
  beforeAll(async () => {
    stopWorker = (await startWorker([agentRun], { databaseUrl, instanceName: `it-${crypto.randomUUID()}` })).stop
  })
  afterAll(() => stopWorker())

  it('loads the entry skill as a step before the first model call, calls a tool, and replies', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const title = `Title-${crypto.randomUUID()}`
    const lessonId = await publishedLesson(admin, { title })
    const reply = `reply-${crypto.randomUUID()}`
    const text = scriptText({ tools: [{ name: 'get_lesson', input: {} }], reply })
    const runId = await startRunOk(member, text, { entrySkill: 'role-play', lessonId })
    const run = await finalRun(member, runId)
    const skill = readSkill('role-play')

    expect(run).toMatchObject({ status: 'completed', error_code: null, entry_skill: 'role-play' })
    const steps = await stepsOf(runId)
    expect(steps.map((s) => [s.position, s.kind, s.key, s.error_code])).toEqual([
      [1, 'skill_load', 'role-play', null],
      [2, 'model_call', null, null],
      [3, 'tool_call', 'get_lesson', null],
      [4, 'model_call', null, null],
    ])
    expect(steps[0]!.content_hash).toBe(hashBody(skill.body))

    const messages = await messagesOf(member, run.conversation_id)
    expect(messages.map((m) => m.role)).toEqual(['user', 'assistant', 'tool', 'assistant', 'tool', 'assistant'])
    expect(messages[2]!.content).toMatchObject([
      {
        type: 'tool-result',
        toolName: 'load_skill',
        output: { type: 'json', value: { skill: 'role-play', instructions: skill.body } },
      },
    ])
    expect(messages[4]!.content).toMatchObject([
      { type: 'tool-result', toolName: 'get_lesson', output: { type: 'json', value: { title } } },
    ])
    expect(messages[5]!.content).toEqual([{ type: 'text', text: reply }])

    // The first model call already holds the skill, as a tool result, and the system text never does.
    const requests = requestsAbout(text)
    expect(requests).toHaveLength(2)
    expect(requests[0]!.messages.map((m) => m.role)).toEqual(['user', 'assistant', 'tool'])
    expect(requests[0]!.messages[2]!.content).toBe(skill.body)
    expect(skill.body.startsWith('SKILL')).toBe(true)
    expect(requests[0]!.system).not.toContain(skill.body)

    // No step and no log line holds an argument or a result.
    for (const secret of [lessonId, title, reply]) {
      expect(JSON.stringify(steps)).not.toContain(secret)
      expect(logged()).not.toContain(secret)
    }
  })

  it.each([
    ['explain', 'explain-passage'],
    ['another', 'explain-passage'],
    ['hint', 'guide-with-questions'],
    ['rolePlay', 'role-play'],
  ] as const)(
    'starts the quick choice %s with a load step of %s before the first model call (E04-REQ-73)',
    async (kind, skill) => {
      const admin = await newCaller({ is_admin: true })
      const member = await newCaller()
      const lessonId = await publishedLesson(admin)
      const sent = choiceMessage(kind === 'hint' ? { kind, n: 1 } : { kind })!
      const text = scriptText({ reply: 'ok' })
      const runId = await startRunOk(member, text, {
        lessonId,
        entrySkill: entrySkill(sent.choice),
        context: { step: 'video', choice: sent.choice, language: 'vi' },
      })
      expect(await finalRun(member, runId)).toMatchObject({ status: 'completed', entry_skill: skill })
      const steps = await stepsOf(runId)
      expect(steps.map((s) => [s.kind, s.key])).toEqual([
        ['skill_load', skill],
        ['model_call', null],
      ])
      // The first model call holds the skill, and the language of the choice inside the untrusted context.
      const [first] = requestsAbout(text)
      expect(first!.messages.at(-1)!.content).toBe(readSkill(skill).body)
      expect(first!.messages[0]!.content).toContain('"language":"vi"')
    },
  )

  it('starts a typed message with no skill, and reads the transcript of the Video the learner is on once the skill is loaded', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const tree = await lessonTree()
    await update(
      'lesson_activities',
      { id: tree.videoId },
      {
        transcript: [
          { start: 0, text: 'hello' },
          { start: 20, text: 'world' },
        ],
      },
    )
    await publish(tree.lessonId, admin.id)
    const context = { step: 'video' as const, position: 6, activity_id: tree.videoId, language: 'en' as const }

    const typed = scriptText({ reply: 'ok' })
    const typedRun = await startRunOk(member, typed, { lessonId: tree.lessonId, context })
    expect(await finalRun(member, typedRun)).toMatchObject({ status: 'completed', entry_skill: null })
    expect((await stepsOf(typedRun)).map((s) => s.kind)).toEqual(['model_call'])

    const text = scriptText({ tools: [{ name: 'read_transcript', input: { position: 6 } }], reply: 'explained' })
    const runId = await startRunOk(member, text, {
      lessonId: tree.lessonId,
      entrySkill: 'explain-passage',
      context: { ...context, choice: 'explain' },
    })
    const run = await finalRun(member, runId)
    expect(run).toMatchObject({ status: 'completed' })
    expect((await stepsOf(runId)).map((s) => [s.kind, s.key, s.error_code])).toEqual([
      ['skill_load', 'explain-passage', null],
      ['model_call', null, null],
      ['tool_call', 'read_transcript', null],
      ['model_call', null, null],
    ])
    const results = (await messagesOf(member, run.conversation_id))
      .filter((m) => m.role === 'tool')
      .map((m) => (m.content as { output: unknown }[])[0]!.output)
    expect(results[1]).toEqual({
      type: 'json',
      value: {
        passages: [
          { start: 0, text: 'hello' },
          { start: 20, text: 'world' },
        ],
      },
    })
    // The model gets the skill bare and the lesson's own text inside a marker (E04-REQ-80).
    const sent = requestsAbout(text)
      .at(-1)!
      .messages.filter((m) => m.role === 'tool')
      .map((m) => m.content)
    expect(sent[0]!.startsWith('SKILL')).toBe(true)
    const open = '<untrusted source="tool-result">'
    expect(sent[1]!.startsWith(open) && sent[1]!.endsWith('</untrusted>')).toBe(true)
    expect(JSON.parse(sent[1]!.slice(open.length, -'</untrusted>'.length))).toEqual({
      passages: [
        { start: 0, text: 'hello' },
        { start: 20, text: 'world' },
      ],
    })
  })

  it('refuses an entry skill the agent does not list, with no model call, and refuses an over-long name at the start function', async () => {
    const member = await newCaller()
    const before = vi.mocked(callModel).mock.calls.length
    const runId = await startRunOk(member, scriptText({ reply: 'x' }), { entrySkill: 'not-a-skill' })
    expect(await finalRun(member, runId)).toMatchObject({ status: 'failed', error_code: 'skill_not_listed' })
    expect(vi.mocked(callModel).mock.calls.length).toBe(before)
    expect(await stepsOf(runId)).toHaveLength(0)

    const direct = (skill: string) =>
      member.client.rpc('start_agent_run', {
        p_message_id: crypto.randomUUID(),
        p_agent_key: 'may',
        p_text: 'hi',
        p_definition_hash: 'h',
        p_entry_skill: skill,
      })
    expect((await direct('x'.repeat(65))).error?.code).toBe('ON003')
    expect((await direct('')).error?.code).toBe('ON003')
  })
})

describe('the loop, called directly', () => {
  it('refuses a gated tool until its skill is loaded, names the skill, and refuses an unlisted skill', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const lessonId = await publishedLesson(admin)
    // No Video is named in this thread's context, so the allowed call ends in its own coded error: what matters is that it ran.
    const get = { name: 'read_transcript', input: { position: 0 } }
    const text = scriptText({
      tools: [
        get,
        { name: 'load_skill', input: { name: 'explain-passage' } },
        get,
        { name: 'load_skill', input: { name: 'not-a-skill' } },
      ],
      reply: 'done',
    })
    const { runId, conversationId } = await newThread(member.id, {
      conversation: { lesson_id: lessonId },
      run: { agent_key: 'may' },
      text,
    })
    await attempt(runId, { ...may, maxSteps: 12 })

    expect(await runOf(member, runId)).toMatchObject({ status: 'completed' })
    const steps = await stepsOf(runId)
    expect(steps.filter((s) => s.kind !== 'model_call').map((s) => [s.kind, s.key, s.error_code])).toEqual([
      ['tool_call', 'read_transcript', 'skill_not_loaded'],
      ['skill_load', 'explain-passage', null],
      ['tool_call', 'read_transcript', 'no_video'],
      ['tool_call', 'load_skill', 'skill_not_listed'],
    ])
    const results = (await messagesOf(member, conversationId))
      .filter((m) => m.role === 'tool')
      .map((m) => (m.content as { output: { type: string; value: { message?: string } } }[])[0]!.output)
    expect(results[0]).toMatchObject({ type: 'error-json', value: { error: 'skill_not_loaded' } })
    expect(results[0]!.value.message).toMatch(/explain-passage|guide-with-questions/)
    expect(results[1]).toMatchObject({ type: 'json', value: { skill: 'explain-passage' } })
    expect(results[2]).toMatchObject({ type: 'error-json', value: { error: 'no_video' } })
    expect(results[3]).toMatchObject({ type: 'error-json', value: { error: 'skill_not_listed' } })
  })

  it('refuses a gated tool in a later run until its skill is loaded again in that run', async () => {
    const member = await newCaller()
    const load = { name: 'load_skill', input: { name: 'about-onda' } }
    const list = { name: 'list_pages' }
    const { runId, conversationId } = await newThread(member.id, {
      conversation: { agent_key: 'may' },
      run: { agent_key: 'may' },
      text: scriptText({ tools: [load, list], reply: 'done' }),
    })
    await attempt(runId, { ...may, maxSteps: 12 })
    expect(await runOf(member, runId)).toMatchObject({ status: 'completed' })

    const laterRunId = await newRun(member.id, conversationId)
    await insert('agent_messages', {
      id: crypto.randomUUID(),
      conversation_id: conversationId,
      member_id: member.id,
      run_id: laterRunId,
      role: 'user',
      content: textParts(scriptText({ tools: [list, load, list], reply: 'done' })),
    })
    await attempt(laterRunId, { ...may, maxSteps: 12 })

    expect(await runOf(member, laterRunId)).toMatchObject({ status: 'completed' })
    const steps = await stepsOf(laterRunId)
    expect(steps.filter((s) => s.kind !== 'model_call').map((s) => [s.kind, s.key, s.error_code])).toEqual([
      ['tool_call', 'list_pages', 'skill_not_loaded'],
      ['skill_load', 'about-onda', null],
      ['tool_call', 'list_pages', null],
    ])
  })

  it('records a different hash when one word of the skill changes, and the same hash when it does not', async () => {
    const member = await newCaller()
    const dir = (edit: (body: string) => string) => {
      const root = mkdtempSync(join(tmpdir(), 'skills-'))
      cpSync(join(process.cwd(), 'server/agents/skills'), root, { recursive: true })
      const file = join(root, 'role-play/SKILL.md')
      writeFileSync(file, edit(readFileSync(file, 'utf8')))
      return root
    }
    const hashWith = async (skillsDir: string) => {
      const agent = { ...wide, skillsDir }
      const { runId } = await thread(member, { reply: 'x' }, { agent, entry_skill: 'role-play' })
      // One thread per member and agent key: a fresh member each time is not needed, as the key is fresh.
      await attempt(runId, agent)
      return (await stepsOf(runId))[0]!.content_hash as string
    }
    const same = dir((t) => t)
    const edited = dir((t) => t.replace('Stay', 'Remain'))
    const first = await hashWith(same)
    expect(await hashWith(same)).toBe(first)
    expect(await hashWith(edited)).not.toBe(first)
  })

  it('sends the same system text and tool list on every call of a run, and leaves out a tool the member may not use', async () => {
    const member = await newCaller()
    const admin = await newCaller({ is_admin: true })
    const script: Script = { tools: [{ name: 'ping' }, { name: 'ping' }, { name: 'admin_probe' }], reply: 'done' }
    const names = (text: string) => requestsAbout(text).map((r) => r.tools!.map((t) => t.name))

    const asMemberText = scriptText(script)
    const t1 = await newThread(member.id, { run: { agent_key: 'wide' }, text: asMemberText })
    await attempt(t1.runId)
    const asAdminText = scriptText(script)
    const t2 = await newThread(admin.id, { run: { agent_key: 'wide' }, text: asAdminText })
    await attempt(t2.runId)

    const memberCalls = requestsAbout(asMemberText)
    expect(memberCalls).toHaveLength(4)
    for (const call of memberCalls) {
      expect(call.system).toBe(memberCalls[0]!.system)
      expect(call.tools).toEqual(memberCalls[0]!.tools)
    }
    expect(names(asMemberText)[0]).toEqual(['get_lesson', 'ping', 'boom', 'load_skill'])
    expect(names(asAdminText)[0]).toEqual(['get_lesson', 'ping', 'boom', 'admin_probe', 'load_skill'])

    // The member asked for the tool anyway: the model is told there is no such tool, and the key stays clear of its text.
    const memberSteps = await stepsOf(t1.runId)
    expect(memberSteps.filter((s) => s.kind === 'tool_call').map((s) => [s.key, s.error_code])).toEqual([
      ['ping', null],
      ['ping', null],
      ['unknown', 'unknown_tool'],
    ])
    const adminSteps = await stepsOf(t2.runId)
    expect(adminSteps.filter((s) => s.kind === 'tool_call').map((s) => [s.key, s.error_code])).toEqual([
      ['ping', null],
      ['ping', null],
      ['admin_probe', null],
    ])
  })

  it('gives the model a coded error when a tool body throws, without its text, and goes on', async () => {
    const member = await newCaller()
    const { runId, conversationId } = await thread(member, { tools: [{ name: 'boom' }], reply: 'recovered' })
    await attempt(runId)
    expect(await runOf(member, runId)).toMatchObject({ status: 'completed' })
    const stored = JSON.stringify(await messagesOf(member, conversationId))
    expect(stored).toContain('tool_failed')
    expect(stored).not.toContain('secret-row-data')
    expect(logged()).not.toContain('secret-row-data')
    expect((await stepsOf(runId)).filter((s) => s.kind === 'tool_call').map((s) => s.error_code)).toEqual([
      'tool_failed',
    ])
  })

  it('keeps the last step of a run that calls tools without end for a reply', async () => {
    const member = await newCaller()
    const agent = { ...wide, key: 'wide-5', maxSteps: 5 }
    const before = pings
    const { runId, conversationId } = await thread(
      member,
      { tools: [{ name: 'ping' }], endless: true, reply: 'from what I have' },
      { agent },
    )
    await attempt(runId, agent)
    expect(await runOf(member, runId)).toMatchObject({ status: 'completed', error_code: null })
    expect((await stepsOf(runId)).map((s) => s.kind)).toEqual([
      'model_call',
      'tool_call',
      'model_call',
      'tool_call',
      'model_call',
    ])
    expect(pings - before).toBe(2)
    const stored = await messagesOf(member, conversationId)
    expect(stored.map((m) => m.role)).toEqual(['user', 'assistant', 'tool', 'assistant', 'tool', 'assistant'])
    expect(stored.at(-1)!.content).toEqual([{ type: 'text', text: 'from what I have' }])
    const requests = vi.mocked(callModel).mock.calls.map(([request]) => request)
    expect(requests.at(-1)!.messages.at(-1)).toMatchObject({
      role: 'tool',
      content: expect.stringMatching(/Not the member|Onda, not the member/),
    })
    expect(requests.at(-1)!.messages.at(-1)!.content.endsWith(LAST_STEP)).toBe(true)
    expect(requests.at(-1)!.messages).toHaveLength(requests.at(-2)!.messages.length + 2)
    expect(requests.at(-1)!.tools).toBeDefined()
    expect(JSON.stringify(requests.at(-2)!.messages)).not.toContain(LAST_STEP)
  })

  it('runs no tool call that leaves no step for the reply, and tells the model so', async () => {
    const member = await newCaller()
    const agent = { ...wide, key: 'wide-3', maxSteps: 3 }
    const before = pings
    const { runId, conversationId } = await thread(member, { reply: 'one ping was enough' }, { agent })
    const real = vi.mocked(callModel).getMockImplementation()!
    vi.mocked(callModel).mockImplementationOnce(async (request, opts) => ({
      ...(await real(request, opts)),
      text: '',
      toolCalls: [
        { id: 'a', name: 'ping', input: {} },
        { id: 'b', name: 'ping', input: {} },
      ],
    }))
    await attempt(runId, agent)
    expect(await runOf(member, runId)).toMatchObject({ status: 'completed', error_code: null })
    expect((await stepsOf(runId)).map((s) => s.kind)).toEqual(['model_call', 'tool_call', 'model_call'])
    expect(pings - before).toBe(1)
    const stored = await messagesOf(member, conversationId)
    const skipped = JSON.stringify(stored.filter((m) => m.role === 'tool').at(-1)!.content)
    expect(skipped).toContain('step_limit')
    expect(skipped).toContain(NOT_RUN)
    expect(skipped).not.toContain(LAST_STEP)
    expect(stored.at(-1)!.content).toEqual([{ type: 'text', text: 'one ping was enough' }])
  })

  it('ends a run whose last step replies and also calls a tool, without the call', async () => {
    const member = await newCaller()
    const agent = { ...wide, key: 'wide-1', maxSteps: 1 }
    const before = pings
    const { runId, conversationId } = await thread(member, { reply: 'my answer' }, { agent })
    const real = vi.mocked(callModel).getMockImplementation()!
    vi.mocked(callModel).mockImplementationOnce(async (request, opts) => ({
      ...(await real(request, opts)),
      toolCalls: [{ id: 'a', name: 'ping', input: {} }],
    }))
    await attempt(runId, agent)
    expect(await runOf(member, runId)).toMatchObject({ status: 'completed', error_code: null })
    expect(pings - before).toBe(0)
    expect((await messagesOf(member, conversationId)).at(-1)!.content).toEqual([{ type: 'text', text: 'my answer' }])
  })

  it('fails a run whose last step replies beside a write, so no reply claims a change', async () => {
    const member = await newCaller()
    const agent = { ...wide, key: 'paint-1', tools: [...wide.tools, 'paint'], maxSteps: 1 }
    const { runId, conversationId } = await thread(member, { reply: 'I will paint it now.' }, { agent })
    const real = vi.mocked(callModel).getMockImplementation()!
    vi.mocked(callModel).mockImplementationOnce(async (request, opts) => ({
      ...(await real(request, opts)),
      toolCalls: [{ id: 'a', name: 'paint', input: {} }],
    }))
    await attempt(runId, agent)
    expect(await runOf(member, runId)).toMatchObject({ status: 'failed', error_code: 'step_limit' })
    expect((await stepsOf(runId)).map((s) => s.kind)).toEqual(['model_call'])
    expect((await messagesOf(member, conversationId)).map((m) => m.role)).toEqual(['user'])
  })

  it('fails a run that answers the notice one step early beside a write, and stores no text', async () => {
    const member = await newCaller()
    const agent = { ...wide, key: 'paint-2', tools: [...wide.tools, 'paint'], maxSteps: 2 }
    const calls = vi.mocked(callModel).mock.calls.length
    const { runId, conversationId } = await thread(member, { reply: 'I will paint it now.' }, { agent })
    const real = vi.mocked(callModel).getMockImplementation()!
    vi.mocked(callModel).mockImplementationOnce(async (request, opts) => ({
      ...(await real(request, opts)),
      toolCalls: [{ id: 'a', name: 'paint', input: {} }],
    }))
    await attempt(runId, agent)
    expect(await runOf(member, runId)).toMatchObject({ status: 'failed', error_code: 'step_limit' })
    expect(vi.mocked(callModel).mock.calls.length - calls).toBe(1)
    expect((await messagesOf(member, conversationId)).map((m) => m.role)).toEqual(['user'])
  })

  it('lets the last step reply after a read asked beside text one step early', async () => {
    const member = await newCaller()
    const agent = { ...wide, key: 'wide-2', maxSteps: 2 }
    const before = pings
    const { runId, conversationId } = await thread(member, { reply: 'the answer' }, { agent })
    const real = vi.mocked(callModel).getMockImplementation()!
    vi.mocked(callModel).mockImplementationOnce(async (request, opts) => ({
      ...(await real(request, opts)),
      text: 'Let me look.',
      toolCalls: [{ id: 'a', name: 'ping', input: {} }],
    }))
    await attempt(runId, agent)
    expect(await runOf(member, runId)).toMatchObject({ status: 'completed', error_code: null })
    expect(pings - before).toBe(0)
    const stored = await messagesOf(member, conversationId)
    expect(stored.map((m) => m.role)).toEqual(['user', 'assistant', 'tool', 'assistant'])
    expect(stored.at(-1)!.content).toEqual([{ type: 'text', text: 'the answer' }])
  })

  it('fails a run whose last step says nothing', async () => {
    const member = await newCaller()
    const agent = { ...wide, key: 'wide-1b', maxSteps: 1 }
    const { runId, conversationId } = await thread(member, { reply: '   ' }, { agent })
    await attempt(runId, agent)
    expect(await runOf(member, runId)).toMatchObject({ status: 'failed', error_code: 'step_limit' })
    expect((await messagesOf(member, conversationId)).map((m) => m.role)).toEqual(['user'])
  })

  it('fails a run whose write has no step left, counting the step the tool records itself', async () => {
    const member = await newCaller()
    const painter = { ...wide, tools: [...wide.tools, 'paint'] }
    // The two steps of the tool would leave no step for the reply.
    const tight = { ...painter, key: 'paint-3', maxSteps: 3 }
    const first = await thread(member, { tools: [{ name: 'paint' }], endless: true }, { agent: tight })
    await attempt(first.runId, tight)
    expect(await runOf(member, first.runId)).toMatchObject({ status: 'failed', error_code: 'step_limit' })
    expect((await stepsOf(first.runId)).map((s) => s.kind)).toEqual(['model_call'])

    // Two calls at once, and room for one: the first is made, and the run fails at the second.
    const other = await newCaller()
    const roomy = { ...painter, key: 'paint-5', maxSteps: 5 }
    const second = await thread(other, { reply: 'both are painted' }, { agent: roomy })
    const real = vi.mocked(callModel).getMockImplementation()!
    vi.mocked(callModel).mockImplementationOnce(async (request, opts) => ({
      ...(await real(request, opts)),
      text: '',
      toolCalls: [
        { id: 'a', name: 'paint', input: {} },
        { id: 'b', name: 'paint', input: {} },
      ],
    }))
    await attempt(second.runId, roomy)
    expect(await runOf(other, second.runId)).toMatchObject({ status: 'failed', error_code: 'step_limit' })
    expect((await stepsOf(second.runId)).map((s) => s.kind)).toEqual(['model_call', 'model_call', 'tool_call'])
    const stored = await messagesOf(other, second.conversationId)
    expect(stored.filter((m) => m.role === 'assistant' && JSON.stringify(m.content).includes('"text"'))).toEqual([])
    expect(JSON.stringify(stored.filter((m) => m.role === 'tool').at(-1)!.content)).toContain(NOT_RUN)
  })

  it('does not repeat a finished tool call when the job fails after the tool step and is retried', async () => {
    const member = await newCaller()
    const { runId, conversationId } = await thread(member, { tools: [{ name: 'ping' }], reply: 'after the retry' })
    const real = vi.mocked(callModel).getMockImplementation()!
    const before = pings
    // The first model call works; the second one fails, as if the worker had died after the tool step.
    vi.mocked(callModel)
      .mockImplementationOnce(real)
      .mockImplementationOnce(async () => Promise.reject(new ModelError('model_error', true)))

    await expect(attempt(runId)).rejects.toMatchObject({ code: 'model_error' })
    expect(await runOf(member, runId)).toMatchObject({ status: 'running' })
    expect((await stepsOf(runId)).map((s) => s.kind)).toEqual(['model_call', 'tool_call'])
    expect(pings - before).toBe(1)

    await attempt(runId, wide, { retryCount: 1 })
    expect(await runOf(member, runId)).toMatchObject({ status: 'completed' })
    expect((await stepsOf(runId)).map((s) => [s.position, s.kind])).toEqual([
      [1, 'model_call'],
      [2, 'tool_call'],
      [3, 'model_call'],
    ])
    expect(pings - before).toBe(1)
    const messages = await messagesOf(member, conversationId)
    expect(messages.map((m) => m.role)).toEqual(['user', 'assistant', 'tool', 'assistant'])
    expect(messages[3]!.content).toEqual([{ type: 'text', text: 'after the retry' }])
  })

  it('runs a call that a crash left without a result, once, when the job is retried', async () => {
    const member = await newCaller()
    const { runId, conversationId } = await thread(member, { tools: [{ name: 'ping' }], reply: 'finished' })
    // The model call committed its message; the worker died before the tool step.
    await sql`insert into public.agent_run_steps (run_id, position, kind, model_class, model, input_tokens, output_tokens, cached_input_tokens, started_at, ended_at)
      values (${runId}, 1, 'model_call', 'dialogue', 'scripted', 1, 1, 0, now(), now())`
    await sql`insert into public.agent_messages (id, conversation_id, member_id, run_id, role, content)
      values (gen_random_uuid(), ${conversationId}, ${member.id}, ${runId}, 'assistant', ${sql.json([{ type: 'tool-call', toolCallId: 'scripted-0', toolName: 'ping', input: {} }])})`
    const before = pings
    await attempt(runId)
    expect(pings - before).toBe(1)
    expect((await stepsOf(runId)).map((s) => [s.position, s.kind])).toEqual([
      [1, 'model_call'],
      [2, 'tool_call'],
      [3, 'model_call'],
    ])
    expect(await runOf(member, runId)).toMatchObject({ status: 'completed' })
  })

  it('fails a run of an agent that the member may not use with no model call, and runs it for a member who may', async () => {
    const member = await newCaller()
    const admin = await newCaller({ is_admin: true })
    const suspended = await newCaller({ status: 'suspended' })
    const adminOnly: AgentDefinition = { ...wide, key: 'admin-only', allow: (m) => m.isAdmin }
    const calls = () => vi.mocked(callModel).mock.calls.length
    const before = calls()

    const denied = await newThread(member.id, { run: { agent_key: 'admin-only' } })
    await attempt(denied.runId, adminOnly)
    expect(await runOf(member, denied.runId)).toMatchObject({ status: 'failed', error_code: 'agent_not_allowed' })
    expect(await stepsOf(denied.runId)).toHaveLength(0)
    const gone = await newThread(suspended.id, { run: { agent_key: 'wide' } })
    await attempt(gone.runId)
    expect(await runOf(suspended, gone.runId)).toBeNull()
    expect((await sql`select status, error_code from public.agent_runs where id = ${gone.runId}`)[0]).toEqual({
      status: 'failed',
      error_code: 'member_not_active',
    })
    expect(calls()).toBe(before)

    const allowed = await newThread(admin.id, { run: { agent_key: 'admin-only' } })
    await attempt(allowed.runId, adminOnly)
    expect(await runOf(admin, allowed.runId)).toMatchObject({ status: 'completed' })
    expect(calls()).toBe(before + 1)
  })

  it('refuses a call past the limit of a tool, and a call with bad arguments, as coded errors the run goes on from', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const lessonId = await publishedLesson(admin)
    const get = { name: 'get_lesson', input: {} }
    const agent = { ...wide, key: 'wide-limit', maxSteps: 20 }
    const { runId } = await thread(
      member,
      {
        tools: [
          { name: 'load_skill', input: { name: 'role-play' } },
          get,
          get,
          get,
          get,
          { name: 'get_lesson', input: { lesson_id: 'not-a-uuid' } },
        ],
        reply: 'done',
      },
      { agent, lessonId },
    )
    await attempt(runId, agent)
    expect(await runOf(member, runId)).toMatchObject({ status: 'completed' })
    expect((await stepsOf(runId)).filter((s) => s.key === 'get_lesson').map((s) => s.error_code)).toEqual([
      null,
      null,
      null,
      'tool_limit',
      'invalid_arguments',
    ])
  })
})

describe('the page tools', () => {
  const page = (
    key: string,
    audience: string[],
    shipped: boolean,
    body = `# ${key}\n\nBody of ${key}.`,
  ): pagesModule.Page => ({ key, title: `Title ${key}`, description: `About ${key}.`, audience, shipped, body })
  const fixture = [
    page('features/learner', ['learner'], true),
    page('features/shared', ['learner', 'admin'], true),
    page('workflows/publish', ['admin'], true),
    page('workflows/studio', ['operator'], true),
    page('features/later', ['learner'], false),
  ]
  const call = (
    tool: 'list_pages' | 'read_page',
    input: unknown,
    who: Caller,
    isAdmin: boolean,
    loaded = new Set(['about-onda']),
  ) =>
    runTool(tools[tool]!, input, {
      sql,
      member: asRun(who, isAdmin),
      agent: may,
      conversation: noConversation,
      loaded,
      gates: new Map([
        ['list_pages', ['about-onda']],
        ['read_page', ['about-onda']],
      ]),
      calls: 0,
    })
  const keys = (outcome: Awaited<ReturnType<typeof call>>) =>
    outcome.ok ? (outcome.value as { pages: { key: string }[] }).pages.map((p) => p.key) : outcome
  beforeEach(() => {
    fixturePages = fixture
  })
  afterEach(() => {
    fixturePages = null
  })

  it('lists the learner pages for a learner, and the admin pages too for an admin, never an operator page or a page that is not shipped', async () => {
    const who = await newCaller()
    expect(keys(await call('list_pages', {}, who, false))).toEqual(['features/learner', 'features/shared'])
    expect(keys(await call('list_pages', {}, who, true))).toEqual([
      'features/learner',
      'features/shared',
      'workflows/publish',
    ])
    const listed = await call('list_pages', {}, who, false)
    expect(JSON.stringify(listed)).not.toContain('Body of')
    expect(listed).toMatchObject({
      ok: true,
      value: {
        pages: [
          { key: 'features/learner', title: 'Title features/learner', description: 'About features/learner.' },
          expect.anything(),
        ],
      },
    })
  })

  it('reads a listed page, and refuses a page of another role, a page that is not shipped, an unlisted key and a path', async () => {
    const who = await newCaller()
    expect(await call('read_page', { page: 'features/learner' }, who, false)).toEqual({
      ok: true,
      value: { page: 'features/learner', content: '# features/learner\n\nBody of features/learner.' },
    })
    expect(await call('read_page', { page: 'workflows/publish' }, who, true)).toMatchObject({ ok: true })
    for (const [key, isAdmin] of [
      ['workflows/publish', false],
      ['workflows/studio', true],
      ['features/later', true],
      ['features/none', false],
      ['../README', false],
      ['/etc/passwd', false],
      ['features/README', false],
      ['docs/features/learner.md', false],
    ] as const) {
      expect(await call('read_page', { page: key }, who, isAdmin)).toMatchObject({ ok: false, code: 'not_found' })
    }
  })

  it('refuses both tools until the skill about-onda is loaded, and allows them after', async () => {
    const who = await newCaller()
    for (const [tool, input] of [
      ['list_pages', {}],
      ['read_page', { page: 'features/learner' }],
    ] as const) {
      const before = await call(tool, input, who, false, new Set())
      expect(before).toMatchObject({ ok: false, code: 'skill_not_loaded' })
      expect(before.ok === false && before.message).toContain('about-onda')
      expect(await call(tool, input, who, false)).toMatchObject({ ok: true })
    }
  })

  it('reads the real pages in a run: the page without front matter and without a Planned section, and refuses a path', async () => {
    fixturePages = null
    const member = await newCaller()
    const agent = { ...may, maxSteps: 12 }
    const { runId, conversationId } = await thread(
      member,
      {
        tools: [
          { name: 'list_pages', input: {} },
          { name: 'load_skill', input: { name: 'about-onda' } },
          { name: 'list_pages', input: {} },
          { name: 'read_page', input: { page: 'features/companion' } },
          { name: 'read_page', input: { page: '../README' } },
        ],
        reply: 'done',
      },
      { agent },
    )
    await attempt(runId, agent)

    expect(await runOf(member, runId)).toMatchObject({ status: 'completed' })
    expect((await stepsOf(runId)).filter((s) => s.kind === 'tool_call').map((s) => [s.key, s.error_code])).toEqual([
      ['list_pages', 'skill_not_loaded'],
      ['list_pages', null],
      ['read_page', null],
      ['read_page', 'not_found'],
    ])
    const results = (await messagesOf(member, conversationId))
      .filter((m) => m.role === 'tool')
      .map((m) => (m.content as { output: { value: Record<string, unknown> } }[])[0]!.output.value)
    expect(results[0]).toMatchObject({ error: 'skill_not_loaded' })
    expect(JSON.stringify(results[2])).toContain('features/my-ocean')
    expect(JSON.stringify(results[2])).toContain('features/lesson-activities')
    expect(JSON.stringify(results[2])).not.toMatch(/features\/README/)
    const content = (results[3] as { content: string }).content
    expect(content).toContain('# Companion')
    // The sources are still planned on that page, so their section must be gone.
    expect(content).not.toMatch(/^---$|Planned|points to the passage it used/m)
    expect(results[4]).toMatchObject({ error: 'not_found' })
  })
})
