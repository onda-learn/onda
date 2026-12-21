import createNextIntlPlugin from 'next-intl/plugin'
import type { NextConfig } from 'next'

const config: NextConfig = {
  output: 'standalone',
}

export default createNextIntlPlugin('./server/i18n/request.ts')(config)
