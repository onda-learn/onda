import createNextIntlPlugin from 'next-intl/plugin'
import type { NextConfig } from 'next'

const config: NextConfig = {
  output: 'standalone',
  // A reference file of 4 MB plus its multipart frame (ADR-0051), under the 4.5 MB that Vercel accepts.
  experimental: { serverActions: { bodySizeLimit: '4200kb' } },
  // Agent prompts, skills, the product pages and the migration file names (the version report) are read from disk at run time, so the standalone build must carry them.
  outputFileTracingIncludes: {
    '/**': [
      './server/agents/prompts/**',
      './server/agents/skills/**',
      './docs/features/*.md',
      './docs/workflows/*.md',
      './supabase/migrations/*.sql',
    ],
  },
}

export default createNextIntlPlugin('./server/i18n/request.ts')(config)
