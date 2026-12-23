import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  exportStep,
  flushTelemetry,
  headersOf,
  spanOf,
  type StepContent,
  type StepRow,
} from '@/server/agents/telemetry'

const runId = '0198c1de-1111-7222-8333-444455556666'
const at = (ms: number) => new Date(1_700_000_000_000 + ms)
const step = (extra: Partial<StepRow> = {}): StepRow => ({
  id: '0198c1de-aaaa-7bbb-8ccc-ddddeeeeffff',
  run_id: runId,
  kind: 'model_call',
  key: null,
  model_class: 'dialogue',
  model: 'model-x',
  input_tokens: 11,
  output_tokens: 3,
  cached_input_tokens: 4,
  verdict: null,
  error_code: null,
  started_at: at(0),
  first_token_at: at(5),
  ended_at: at(20),
  agent_key: 'may',
  conversation_id: 'c1',
  ...extra,
})
const content: StepContent = {
  request: { system: 'secret system', messages: [{ role: 'user', content: 'secret question' }] },
  reply: { text: 'secret answer', toolCalls: [], finish: 'stop' },
}
const read = (span: ReturnType<typeof spanOf>) =>
  Object.fromEntries(span.attributes.map((a) => [a.key, Object.values(a.value)[0]]))

describe('spanOf', () => {
  it('builds a model call from its row, on the trace of its run', () => {
    const span = spanOf(step())
    expect(span).toMatchObject({
      traceId: runId.replaceAll('-', ''),
      name: 'chat model-x',
      kind: 3,
      startTimeUnixNano: '1700000000000000000',
      endTimeUnixNano: '1700000000020000000',
    })
    expect(span.spanId).toMatch(/^[0-9a-f]{16}$/)
    expect(span).not.toHaveProperty('status')
    expect(read(span)).toEqual({
      'gen_ai.operation.name': 'chat',
      'gen_ai.agent.name': 'may',
      'gen_ai.conversation.id': 'c1',
      'gen_ai.provider.name': 'openai-compatible',
      'gen_ai.response.model': 'model-x',
      'gen_ai.response.time_to_first_chunk': 0.005,
      'gen_ai.usage.input_tokens': '11',
      'gen_ai.usage.output_tokens': '3',
      'gen_ai.usage.cache_read.input_tokens': '4',
      'onda.run.id': runId,
      'onda.step.id': step().id,
      'onda.model_class': 'dialogue',
    })
  })

  it('names the tool, marks a failed step and carries the guardrail verdict', () => {
    const call = { model: null, model_class: null, input_tokens: null, output_tokens: null, cached_input_tokens: null }
    const failed = spanOf(step({ ...call, kind: 'tool_call', key: 'get_lesson', error_code: 'not_found' }))
    expect(failed).toMatchObject({
      name: 'execute_tool get_lesson',
      kind: 1,
      status: { code: 2, message: 'not_found' },
    })
    expect(read(failed)).toMatchObject({ 'gen_ai.tool.name': 'get_lesson', 'error.type': 'not_found' })
    expect(read(spanOf(step({ ...call, kind: 'skill_load', key: 'explain' })))).toMatchObject({
      'gen_ai.tool.name': 'load_skill',
      'onda.skill': 'explain',
    })
    const flagged = spanOf(step({ ...call, kind: 'term_check', verdict: 'flagged' }))
    expect(flagged.name).toBe('term_check')
    expect(read(flagged)).toMatchObject({ 'onda.guardrail.verdict': 'flagged' })
  })

  it('gives a step with no run a trace of its own, and an image step its bare model id', () => {
    expect(spanOf(step({ run_id: null })).traceId).toBe(step().id.replaceAll('-', ''))
    expect(spanOf(step({ model_class: 'image', model: 'openai-compatible-chat:a:b' })).name).toBe(
      'generate_content a:b',
    )
  })
})

describe('the name of a member', () => {
  it('is withheld from the result of `get_learner`, in its own step and in later requests', () => {
    const call = { id: 'c1', name: 'get_learner', input: {} }
    const own = spanOf(step({ kind: 'tool_call', key: 'get_learner' }), { call, result: { display_name: 'Lan' } })
    const later = spanOf(step(), {
      request: {
        system: 's',
        messages: [
          { role: 'assistant', content: '', toolCalls: [call] },
          { role: 'tool', content: '{"display_name":"Lan"}', toolCallId: 'c1', toolName: 'get_learner' },
          { role: 'tool', content: 'lesson text', toolCallId: 'c2', toolName: 'get_lesson' },
        ],
      },
      reply: null,
    })
    expect(JSON.stringify([own, later])).not.toContain('Lan')
    expect(JSON.stringify(later)).toContain('lesson text')
  })
})

describe('headersOf', () => {
  it('splits on the first equals sign and decodes the value', () => {
    expect(headersOf('Authorization=Basic%20YTpi==, x-a=1')).toEqual({ Authorization: 'Basic YTpi==', 'x-a': '1' })
    expect(headersOf('Authorization=Bearer sk-1,x=100%')).toEqual({ Authorization: 'Bearer sk-1', x: '100%' })
    expect(headersOf(undefined)).toEqual({})
  })
})

describe('exportStep', () => {
  afterEach(() => vi.restoreAllMocks())
  const env = { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://otel.test/base/', OTEL_EXPORTER_OTLP_HEADERS: 'x-key=s3cret' }
  const respond = (status: number) =>
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('{}', { status }))

  it('sends nothing with no endpoint', async () => {
    const fetched = respond(200)
    exportStep(step(), content, {})
    await flushTelemetry()
    expect(fetched).not.toHaveBeenCalled()
  })

  it('posts JSON with the headers, and text only when the setting is `true`', async () => {
    const fetched = respond(200)
    for (const ONDA_TELEMETRY_CONTENT of [undefined, 'false', 'true'])
      exportStep(step(), content, { ...env, ONDA_TELEMETRY_CONTENT })
    await flushTelemetry()
    const [url, init] = fetched.mock.calls[0]!
    expect(url).toBe('http://otel.test/base/v1/traces')
    expect(init!.headers).toEqual({ 'x-key': 's3cret', 'content-type': 'application/json' })
    const bodies = fetched.mock.calls.map(([, i]) => String(i!.body))
    expect(bodies[0]).not.toContain('secret')
    expect(bodies[1]).not.toContain('secret')
    for (const text of ['secret system', 'secret question', 'secret answer']) expect(bodies[2]).toContain(text)
  })

  it('logs one line while exports fail, with no secret in it', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    respond(401)
    exportStep(step(), content, env)
    await flushTelemetry()
    exportStep(step(), content, { ...env, OTEL_EXPORTER_OTLP_HEADERS: 'x-key=s3cret%0Abad' })
    await flushTelemetry()
    expect(logged.mock.calls).toEqual([['telemetry export failed error=http_401']])
  })
})
