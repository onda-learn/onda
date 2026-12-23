import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const eslint = new ESLint({ overrideConfigFile: 'eslint.config.mjs' })

async function messages(filePath: string, code: string) {
  const [result] = await eslint.lintText(code, { filePath })
  return result?.messages.map((m) => `${m.ruleId}: ${m.message}`).join('\n') ?? ''
}

describe('tool factory (ADR-0004)', () => {
  const cast = "import type { Tool } from './tool.ts'\nexport const t = { key: 'x' } as unknown as Tool\n"
  it('rejects a cast to Tool outside tool.ts', async () => {
    expect(await messages('server/agents/tools.ts', cast)).toContain('tool-factory')
    expect(
      await messages(
        'server/agents/tools.ts',
        "import type { Tool } from './tool.ts'\nexport const t = { key: 'x' } satisfies Tool\n",
      ),
    ).toContain('tool-factory')
  })
  it('allows the cast inside tool.ts and a tool built with defineTool', async () => {
    expect(await messages('server/agents/tool.ts', cast)).toBe('')
    expect(
      await messages(
        'server/agents/tools.ts',
        "import { defineTool } from './tool.ts'\nexport const t = defineTool({} as never)\n",
      ),
    ).toBe('')
  })
})

describe('model names (ADR-0008)', () => {
  const names = [
    "export const m = 'gpt-4o'\n",
    "export const m = 'openai-compatible:local'\n",
    'export const m = `claude-${1}`\n',
    "export const m = 'text-embedding-3-small'\n",
  ]
  it('rejects a model name outside the gateway', async () => {
    for (const code of names) expect(await messages('features/companion/bad.ts', code), code).toContain('model-name')
  })
  it('allows a model name in the gateway, tests, evals and plain text', async () => {
    expect(await messages('server/agents/gateway.ts', names[0]!)).toBe('')
    for (const file of ['server/agents/__tests__/a.test.ts', 'evals/a.ts', 'scripts/a.ts', 'playwright.config.ts'])
      expect(await messages(file, names[1]!), file).toBe('')
    expect(await messages('features/companion/ok.ts', "export const m = 'light'\n")).toBe('')
  })
})

describe('database driver (ADR-0029)', () => {
  const value = "import postgres from 'postgres'\nexport const sql = postgres\n"
  const type = "import type postgres from 'postgres'\nexport type Sql = postgres.Sql\n"
  it('rejects a value import of postgres outside the worker', async () => {
    expect(await messages('server/agents/run.ts', value)).toContain('database-driver-boundary')
    expect(await messages('features/access/bad.ts', value)).toContain('database-driver-boundary')
  })
  it('allows a value import in the worker and a type import anywhere', async () => {
    expect(await messages('server/worker/worker.ts', value)).toBe('')
    expect(await messages('server/agents/run.ts', type)).toBe('')
  })
})
