import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const eslint = new ESLint({ overrideConfigFile: 'eslint.config.mjs' })

async function messages(filePath: string, code: string) {
  const [result] = await eslint.lintText(code, { filePath })
  return result?.messages.map((m) => `${m.ruleId}: ${m.message}`) ?? []
}

const serviceImport =
  "import { serviceClient } from '@/server/privileged/service-client'\nexport const x = serviceClient\n"

describe('import boundaries (AD-3, AD-9)', () => {
  it('rejects the service client outside server/privileged/', async () => {
    const found = await messages('features/learning/bad.ts', serviceImport)
    expect(found.join('\n')).toContain('service-client-boundary')
  })

  it('allows the service client inside server/privileged/', async () => {
    expect(await messages('server/privileged/scoring.ts', serviceImport)).toEqual([])
  })

  it('rejects a relative import of the service client', async () => {
    const code =
      "import { serviceClient } from '../../server/privileged/service-client'\nexport const x = serviceClient\n"
    expect((await messages('features/a/bad.ts', code)).join('\n')).toContain('service-client-boundary')
  })

  const storageCall = 'export const x = (c: { storage: { from(b: string): unknown } }) => c.storage.from("b")\n'

  it('rejects a Storage API call outside its module', async () => {
    expect((await messages('features/authoring/bad.ts', storageCall)).join('\n')).toContain('storage-boundary')
  })

  it('allows a Storage API call in server/privileged/storage.ts', async () => {
    expect(await messages('server/privileged/storage.ts', storageCall)).toEqual([])
  })

  const player = "import ReactPlayer from 'react-player'\nexport const x = ReactPlayer\n"

  it('rejects a player import outside the video component', async () => {
    expect((await messages('features/learning/bad.tsx', player)).join('\n')).toContain('player-boundary')
  })

  it('allows a player import in the video component', async () => {
    expect(await messages('features/learning/components/video-player.tsx', player)).toEqual([])
  })

  const studioImport = "import { screens } from '@/app/studio/screens'\nexport const x = screens\n"

  it('rejects an import from app/studio/ in production code', async () => {
    expect((await messages('features/learning/bad.ts', studioImport)).join('\n')).toContain('studio-boundary')
    expect((await messages('app/page.tsx', studioImport)).join('\n')).toContain('studio-boundary')
  })

  it('rejects a relative import from app/studio/', async () => {
    const code = "import { screens } from '../../app/studio/screens'\nexport const x = screens\n"
    expect((await messages('features/a/bad.ts', code)).join('\n')).toContain('studio-boundary')
  })

  it('allows the studio to import itself and production components', async () => {
    expect(await messages('app/studio/quiz/page.tsx', studioImport)).toEqual([])
  })

  const aiImports = ["import { x } from 'ai'", "import { x } from '@ai-sdk/openai'", "import { x } from 'ai/rsc'"].map(
    (i) => `${i}\nexport const y = x\n`,
  )

  it('rejects an AI package import outside the model gateway', async () => {
    for (const code of aiImports) {
      for (const file of [
        'features/companion/bad.ts',
        'server/agents/run.ts',
        'server/privileged/bad.ts',
        'app/studio/bad.tsx',
        'tests/bad.ts',
      ]) {
        expect((await messages(file, code)).join('\n'), `${file}: ${code}`).toContain('ai-boundary')
      }
    }
  })

  it('allows an AI package import in the model gateway', async () => {
    for (const code of aiImports) expect(await messages('server/agents/gateway.ts', code)).toEqual([])
  })

  it('keeps the other boundaries in the model gateway', async () => {
    expect((await messages('server/agents/gateway.ts', serviceImport)).join('\n')).toContain('service-client-boundary')
  })

  const fsrsImports = ["import { x } from 'ts-fsrs'", "import { x } from 'ts-fsrs/models/fsrs-7'"].map(
    (i) => `${i}\nexport const y = x\n`,
  )

  it('rejects a ts-fsrs import outside the scheduling module (ADR-0026)', async () => {
    for (const code of fsrsImports) {
      for (const file of [
        'features/review/bad.ts',
        'server/review/other.ts',
        'server/privileged/bad.ts',
        'server/agents/gateway.ts',
        'app/studio/bad.tsx',
        'tests/bad.ts',
      ]) {
        expect((await messages(file, code)).join('\n'), `${file}: ${code}`).toContain('scheduler-boundary')
      }
    }
  })

  it('allows a ts-fsrs import in the scheduling module and keeps its other boundaries', async () => {
    for (const code of fsrsImports) expect(await messages('server/review/schedule-review.ts', code)).toEqual([])
    expect((await messages('server/review/schedule-review.ts', serviceImport)).join('\n')).toContain(
      'service-client-boundary',
    )
    expect((await messages('server/review/schedule-review.ts', aiImports[0]!)).join('\n')).toContain('ai-boundary')
  })
})

describe('the tool boundary', () => {
  const lint = async (path: string, from: string) =>
    (await messages(path, `import { x } from '${from}'\nexport const y = x\n`)).join('\n')

  it('rejects an import of the application from the tool', async () => {
    expect(await lint('cli/src/bad.ts', '@/server/result')).toContain('tool-boundary')
    expect(await lint('cli/src/bad.ts', '../../server/result')).toContain('tool-boundary')
    expect(await lint('cli/src/__tests__/bad.test.ts', '../../../features/access')).toContain('tool-boundary')
  })

  it('allows the tool its own files', async () => {
    expect(await lint('cli/src/__tests__/a.test.ts', '../cli.ts')).toBe('')
  })

  it('rejects an import of the tool from the application', async () => {
    for (const path of ['features/a/bad.ts', 'server/privileged/bad.ts', 'tests/e2e/bad.ts']) {
      expect(await lint(path, '../../cli/src/api'), path).toContain('tool-boundary')
    }
    expect(await lint('app/page.tsx', '@/cli/src/api')).toContain('tool-boundary')
  })
})
