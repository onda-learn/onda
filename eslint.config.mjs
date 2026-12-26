import nextCoreWebVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'
import boundaries from './lint/import-boundaries.mjs'
import adrRules from './lint/adr-rules.mjs'

const config = [
  {
    ignores: [
      '_bmad/**',
      '_bmad-output/**',
      '.agents/**',
      '.claude/**',
      '.research-library/**',
      'docs/**',
      '.next/**',
      'node_modules/**',
      'cli/dist/**',
      'cli/dist-pack/**',
      'next-env.d.ts',
      'playwright-report/**',
      'test-results/**',
    ],
  },
  ...nextCoreWebVitals,
  ...nextTypescript,
  ...boundaries,
  ...adrRules,
]

export default config
