import nextCoreWebVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'
import boundaries from './lint/import-boundaries.mjs'

const config = [
  { ignores: ['_bmad/**', '_bmad-output/**', '.agents/**', '.claude/**', '.research-library/**', 'docs/**', '.next/**', 'node_modules/**', 'next-env.d.ts', 'playwright-report/**', 'test-results/**'] },
  ...nextCoreWebVitals,
  ...nextTypescript,
  ...boundaries,
]

export default config
