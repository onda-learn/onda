import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { defineTool, ToolError, runTool, type Member, type Tool } from '../tool.ts'

const member: Member = { id: 'm-1', isAdmin: false }
const admin: Member = { id: 'a-1', isAdmin: true }

// The tool body never gets the sql connection, so a bare object stands in for it.
const context = (extra: Partial<Parameters<typeof runTool>[2]> = {}) => ({
  sql: {} as never,
  member,
  agent: { skills: [] },
  conversation: { lessonId: null, context: null },
  loaded: new Set<string>(),
  gates: new Map<string, string[]>(),
  calls: 0,
  ...extra,
})

const make = (run: Tool['run'], extra: Partial<Parameters<typeof defineTool>[0]> = {}) =>
  defineTool({
    key: 't',
    description: 'd',
    level: 'read',
    schema: z.strictObject({ n: z.number() }),
    allow: (m) => m.isAdmin,
    run,
    ...extra,
  } as Parameters<typeof defineTool>[0])

describe('registering a tool', () => {
  it('refuses a tool of level approve until the approval flow exists', () => {
    expect(() => make(async () => 1, { level: 'approve' })).toThrow(/approve/)
  })
  it('accepts a read tool and a write tool', () => {
    expect(make(async () => 1, { level: 'read' }).level).toBe('read')
    expect(make(async () => 1, { level: 'write' }).level).toBe('write')
  })
})

describe('a tool call', () => {
  it('runs the body and returns its value when every check passes', async () => {
    const run = vi.fn(async (args: { n: number }) => ({ doubled: args.n * 2 }))
    expect(await runTool(make(run as Tool['run']), { n: 2 }, context({ member: admin }))).toEqual({
      ok: true,
      value: { doubled: 4 },
    })
    expect(run).toHaveBeenCalledOnce()
  })

  it('refuses bad arguments with a code, and runs no later check and no body', async () => {
    const run = vi.fn()
    const allow = vi.fn(() => true)
    const outcome = await runTool(make(run, { allow }), { n: 'x' }, context())
    expect(outcome).toMatchObject({ ok: false, code: 'invalid_arguments' })
    expect(allow).not.toHaveBeenCalled()
    expect(run).not.toHaveBeenCalled()
  })

  it('refuses a member without the right, before limits and the body', async () => {
    const run = vi.fn()
    const outcome = await runTool(make(run, { maxCalls: 1 }), { n: 1 }, context({ calls: 5 }))
    expect(outcome).toMatchObject({ ok: false, code: 'not_allowed' })
    expect(run).not.toHaveBeenCalled()
  })

  it('refuses a call past the limit, and allows the call just inside it', async () => {
    const run = vi.fn(async () => 'ok')
    const tool = make(run, { maxCalls: 2 })
    expect(await runTool(tool, { n: 1 }, context({ member: admin, calls: 1 }))).toEqual({ ok: true, value: 'ok' })
    expect(await runTool(tool, { n: 1 }, context({ member: admin, calls: 2 }))).toMatchObject({
      ok: false,
      code: 'tool_limit',
    })
    expect(run).toHaveBeenCalledOnce()
  })

  it('returns a coded error when the body throws, without the thrown text', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const outcome = await runTool(
      make(async () => Promise.reject(new Error('secret-detail-9'))),
      { n: 1 },
      context({ member: admin }),
    )
    expect(outcome).toMatchObject({ ok: false, code: 'tool_failed' })
    expect(JSON.stringify(outcome)).not.toContain('secret-detail-9')
    expect(vi.mocked(console.error).mock.calls.flat().join(' ')).not.toContain('secret-detail-9')
    vi.restoreAllMocks()
  })

  it('passes on the code and text of an error the body raised on purpose', async () => {
    const outcome = await runTool(
      make(async () => Promise.reject(new ToolError('not_found', 'No such lesson.'))),
      { n: 1 },
      context({ member: admin }),
    )
    expect(outcome).toEqual({ ok: false, code: 'not_found', message: 'No such lesson.' })
  })

  it('refuses a result that is too large to store', async () => {
    const outcome = await runTool(
      make(async () => 'x'.repeat(20_000)),
      { n: 1 },
      context({ member: admin }),
    )
    expect(outcome).toMatchObject({ ok: false, code: 'tool_result_invalid' })
  })

  it('refuses a tool that a skill names until that skill is loaded, and names the skill', async () => {
    const run = vi.fn(async () => 'ok')
    const tool = make(run)
    const gates = new Map([['t', ['self-check']]])
    const before = await runTool(tool, { n: 1 }, context({ member: admin, gates }))
    expect(before).toMatchObject({ ok: false, code: 'skill_not_loaded' })
    expect(before.ok === false && before.message).toContain('self-check')
    expect(run).not.toHaveBeenCalled()
    expect(await runTool(tool, { n: 1 }, context({ member: admin, gates, loaded: new Set(['self-check']) }))).toEqual({
      ok: true,
      value: 'ok',
    })
  })
})
