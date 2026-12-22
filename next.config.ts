import createNextIntlPlugin from 'next-intl/plugin'
import type { NextConfig } from 'next'

const config: NextConfig = {
  output: 'standalone',
  // Agent prompts are read from disk at run time, so the standalone build must carry them.
  outputFileTracingIncludes: { '/**': ['./server/agents/prompts/**'] },
}

export default createNextIntlPlugin('./server/i18n/request.ts')(config)
