import createNextIntlPlugin from 'next-intl/plugin'
import type { NextConfig } from 'next'

const config: NextConfig = {
  output: 'standalone',
  // Agent prompts, skills and the product pages are read from disk at run time, so the standalone build must carry them.
  outputFileTracingIncludes: { '/**': ['./server/agents/prompts/**', './server/agents/skills/**', './docs/features/*.md', './docs/workflows/*.md'] },
}

export default createNextIntlPlugin('./server/i18n/request.ts')(config)
