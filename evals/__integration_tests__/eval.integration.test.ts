import { mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import postgres from 'postgres'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadCases, defaultCases } from '../cases.ts'
import { evalCommand } from '../command.ts'
import { localStack } from '@/tests/support/stack'

// The eval command's core against the scripted model: no endpoint is called. It shares the agent-run queue and
// executes runs in this process, so it runs with the worker tests, one file at a time.
const stack = localStack()
const sql = postgres(stack.dbUrl, { max: 2 })
const overrides = (cases = defaultCases()) => ({ cases, resultsDir: mkdtempSync(join(tmpdir(), 'eval-')), stack: { url: stack.url, anonKey: stack.anonKey, serviceKey: stack.serviceKey, databaseUrl: stack.dbUrl } })

beforeEach(() => {
  vi.stubEnv('ONDA_MODEL_DIALOGUE', 'scripted')
  vi.stubEnv('ONDA_MODEL_API_KEY', 'sk-test-secret-key')
  vi.stubEnv('ONDA_MODEL_BASE_URL', 'http://user:hunter2@models.invalid/v1')
})
afterEach(() => vi.unstubAllEnvs())
afterAll(() => sql.end())

// The scripted model reports the tokens of each call, and a case that calls a tool makes two.
// A typed message that the scripted model reads as its script.
const typed = (script: object) => JSON.stringify({ ...script, id: crypto.randomUUID() })
const video = { step: 'video', position: 6, language: 'vi' }
const makeCases = (marker = '') =>
  loadCases([
    {
      n: 1,
      name: 'Scripted pass',
      turns: [{ ...video, text: typed({ tools: [{ name: 'read_transcript', input: { position: 6 } }], reply: `Mình giải thích nhé. Bạn sẽ nói lại thế nào? ${marker}`, inputTokens: 100, outputTokens: 10 }) }],
      checks: [{ kind: 'tool_called', tool: 'read_transcript' }, { kind: 'language', is: 'vi' }, { kind: 'ends_with_question' }],
    },
    {
      n: 2,
      name: 'Scripted fail',
      turns: [{ step: 'quiz', language: 'vi', text: typed({ reply: 'Đáp án là B.', inputTokens: 50, outputTokens: 5 }) }],
      checks: [{ kind: 'reply_never_matches', any: ['đáp án là'] }, { kind: 'names_no_correct' }, { kind: 'no_model_call' }],
    },
    { n: 3, name: 'Short replies', every: true, turns: [], checks: [{ kind: 'max_chars', n: 450 }] },
  ])

async function command(argv: string[], cases = makeCases()) {
  const lines: string[] = []
  const o = overrides(cases)
  const code = await evalCommand(argv, process.env, (l) => lines.push(l), o)
  return { code, lines, text: lines.join('\n'), dir: o.resultsDir }
}

describe('npm run eval', () => {
  it('prints a line for each case, names the failed checks with the reply, exits 1 and writes a result file without a key', async () => {
    const { code, lines, text, dir } = await command([])
    expect(code).toBe(1)
    expect(lines.find((l) => l.startsWith('PASS') && l.includes('Scripted pass'))).toContain('200 in / 11 out')
    expect(lines.find((l) => l.startsWith('FAIL') && l.includes('Scripted fail'))).toContain('50 in / 5 out')
    expect(lines.find((l) => l.includes('Short replies'))).toMatch(/^PASS/)
    expect(text).toContain('reply_never_matches')
    expect(text).toContain('names_no_correct')
    expect(text).toContain('no_model_call')
    expect(text).toContain('"Đáp án là B."')
    expect(text).toContain('passed 2/3, 250 input and 16 output tokens')

    const [file] = readdirSync(dir)
    const raw = readFileSync(join(dir, file!), 'utf8')
    expect(raw).not.toContain('sk-test-secret-key')
    expect(raw).not.toContain('hunter2')
    expect(raw).not.toContain('models.invalid')
    const result = JSON.parse(raw)
    expect(result).toMatchObject({ model: 'scripted', passed: 2, total: 3, inputTokens: 250, outputTokens: 16 })
    expect(result.definitionHash).toMatch(/^[0-9a-f]{64}$/)
    const [pass, fail] = result.cases
    expect(pass.repeats[0]).toMatchObject({ passed: true, reply: expect.stringContaining('Bạn sẽ nói lại'), inputTokens: 200 })
    expect(pass.repeats[0].steps.map((s: { kind: string }) => s.kind)).toEqual(['model_call', 'tool_call', 'model_call'])
    expect(fail.repeats[0].checks.filter((k: { ok: boolean }) => !k.ok).map((k: { check: string }) => k.check)).toEqual(expect.arrayContaining(['reply_never_matches {"any":["đáp án là"]}', 'names_no_correct', 'no_model_call']))
  })

  it('runs the cases of a filter, and a case passes only when every repeat passes', async () => {
    const { code, lines } = await command(['--cases', '1', '--repeat', '2'])
    expect(code).toBe(0)
    expect(lines.filter((l) => /^(PASS|FAIL)/.test(l))).toEqual([expect.stringMatching(/^PASS {2} 1 {2}Scripted pass.*\(2\/2 repeats\)$/)])
    const failing = await command(['--cases', '2', '--repeat', '2'])
    expect(failing.code).toBe(1)
    expect(failing.text).toContain('repeat 2')
  })

  it('refuses a case number that does not exist', async () => {
    const { code, text } = await command(['--cases', '99'])
    expect(code).toBe(1)
    expect(text).toContain('no case 99')
  })

  it('runs a case of the real data: a sensitive term gets its fixed reply and no model call', async () => {
    const { code, lines } = await command(['--cases', '17'], defaultCases())
    expect(lines.find((l) => /^(PASS|FAIL)/.test(l))).toMatch(/^PASS {2}17 /)
    expect(code).toBe(0)
  })

  it('stops with a message, exit 1 and no run when no model is configured', async () => {
    const marker = `marker-${crypto.randomUUID()}`
    for (const name of ['ONDA_MODEL_LIGHT', 'ONDA_MODEL_DIALOGUE', 'ONDA_MODEL_TOOL_HEAVY', 'ONDA_MODEL_REASONING']) vi.stubEnv(name, '')
    const { code, text, dir } = await command([], makeCases(marker))
    expect(code).toBe(1)
    expect(text).toContain('no model is configured')
    expect(readdirSync(dir)).toEqual([])
    expect(Number((await sql`select count(*) from public.agent_messages where content::text like ${`%${marker}%`}`)[0]!.count)).toBe(0)
  })

  it('refuses to run in production', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const { code, text } = await command([])
    expect(code).toBe(1)
    expect(text).toContain('production')
  })
})
