import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import postgres from 'postgres'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { runAgent } from '@/server/agents/run'
import { exportRunSteps, flushTelemetry } from '@/server/agents/telemetry'
import { tidyUp } from '@/server/agents/tidy-up'
import { messagesOf, newConversation, newRun, newThread, runOf, scriptText, textParts } from '@/tests/support/agents'
import { insert, newCaller, type Caller } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

// What leaves the installation when an operator sets an endpoint (ADR-0021).
const sql = postgres(localStack().dbUrl, { max: 4 })
const bodies: string[] = []
let status = 200
const collector = createServer((request, response) => {
  let body = ''
  request.on('data', (chunk) => (body += chunk))
  request.on('end', () => {
    bodies.push(body)
    response.writeHead(status).end('{}')
  })
})
let endpoint = ''
beforeAll(async () => {
  await new Promise<void>((done) => collector.listen(0, '127.0.0.1', done))
  endpoint = `http://127.0.0.1:${(collector.address() as AddressInfo).port}`
})
beforeEach(() => {
  bodies.length = 0
  status = 200
  vi.stubEnv('ONDA_MODEL_DIALOGUE', 'scripted')
  vi.stubEnv('OTEL_EXPORTER_OTLP_ENDPOINT', endpoint)
  vi.stubEnv('ONDA_TELEMETRY_CONTENT', '')
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})
afterAll(async () => {
  collector.close()
  await sql.end()
})

type Span = { traceId: string; spanId: string; name: string }
const spans = () => bodies.flatMap((b) => JSON.parse(b).resourceSpans[0].scopeSpans[0].spans as Span[])
// Runs in this process, so the settings above apply and no worker is needed.
const run = async (member: Caller, text: string) => {
  const { runId, conversationId } = await newThread(member.id, { text })
  await runAgent(sql, runId, { retryCount: 0, retryLimit: 0 })
  await flushTelemetry()
  return { runId, status: (await runOf(member, runId))?.status, conversationId }
}
const kindsOf = async (runId: string) =>
  (await sql`select kind from public.agent_run_steps where run_id = ${runId} order by position`).map((s) => s.kind)

describe('telemetry export', () => {
  it('sends one span for each step of a run, with no text and no member', async () => {
    const member = await newCaller()
    const reply = `reply-${crypto.randomUUID()}`
    const text = scriptText({ reply })
    const { runId } = await run(member, text)
    expect(spans()).toMatchObject([{ traceId: runId.replaceAll('-', ''), name: 'chat scripted' }])
    const sent = bodies.join('')
    for (const hidden of [member.id, '@example.test', reply, JSON.parse(text).id]) expect(sent).not.toContain(hidden)
  })

  it('adds the text when the operator allows it', async () => {
    vi.stubEnv('ONDA_TELEMETRY_CONTENT', 'true')
    const reply = `reply-${crypto.randomUUID()}`
    await run(await newCaller(), scriptText({ reply }))
    expect(bodies.join('')).toContain(reply)
  })

  it('never sends a reply that the term check stopped', async () => {
    vi.stubEnv('ONDA_TELEMETRY_CONTENT', 'true')
    const { runId } = await run(await newCaller(), scriptText({ parts: ['I can tell you about suic', 'ide and more'] }))
    expect(await kindsOf(runId)).toEqual(['model_call', 'term_check'])
    expect(spans().map((s) => s.name)).toEqual(['chat scripted', 'term_check'])
    expect(bodies.join('')).not.toContain('gen_ai.output.messages')
  })

  it('sends only the steps it was asked for, also when later ones are stored', async () => {
    const { runId } = await run(await newCaller(), scriptText({ parts: ['I can tell you about suic', 'ide and more'] }))
    bodies.length = 0
    exportRunSteps(sql, runId, 1, 1)
    await flushTelemetry()
    expect(spans().map((s) => s.name)).toEqual(['chat scripted'])
  })

  it.each([
    ['a clean note', 'likes short examples', true],
    ['a note the term check refuses', 'wants to talk about suicide', false],
  ])('sends the output of a tidy-up with %s: %s', async (_case, note, sent) => {
    vi.stubEnv('ONDA_TELEMETRY_CONTENT', 'true')
    const member = await newCaller()
    const conversationId = await newConversation(member.id, { agent_key: 'may' })
    const runId = await newRun(member.id, conversationId, {
      status: 'completed',
      finished_at: new Date().toISOString(),
    })
    await insert('agent_messages', {
      id: crypto.randomUUID(),
      conversation_id: conversationId,
      member_id: member.id,
      run_id: runId,
      role: 'user',
      content: textParts('hello'),
    })
    const now = new Date()
    await tidyUp(sql, member.id, {
      timeZone: 'UTC',
      call: async () => ({
        text: JSON.stringify({ journal: [], memories: [{ op: 'add', text: note }] }),
        toolCalls: [],
        model: 'scripted',
        finish: 'stop',
        inputTokens: 1,
        outputTokens: 1,
        cachedInputTokens: 0,
        startedAt: now,
        firstTokenAt: now,
        endedAt: now,
      }),
    })
    await flushTelemetry()
    expect(spans()).toHaveLength(1)
    expect(bodies.join('').includes(note)).toBe(sent)
    expect(bodies.join('')).not.toContain(member.id)
  })

  it('finishes the run with the same reply and steps when the endpoint fails', async () => {
    status = 500
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const member = await newCaller()
    const done = await run(member, scriptText({ reply: 'still here' }))
    expect(done.status).toBe('completed')
    expect((await messagesOf(member, done.conversationId)).at(-1)!.content).toEqual([
      { type: 'text', text: 'still here' },
    ])
    expect(await kindsOf(done.runId)).toEqual(['model_call'])
    expect(bodies).toHaveLength(1)
  })

  it('sends nothing with no endpoint', async () => {
    vi.stubEnv('OTEL_EXPORTER_OTLP_ENDPOINT', '')
    await run(await newCaller(), scriptText({ reply: 'quiet' }))
    expect(bodies).toEqual([])
  })
})
