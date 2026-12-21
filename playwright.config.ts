import { defineConfig, devices } from '@playwright/test'

const prod = 3100
const dev = 3101

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  // The browser band runs at a phone viewport (ADR-0018).
  projects: [
    { name: 'phone', testIgnore: /studio\.spec|smoke\.spec/, use: { ...devices['Pixel 7'], baseURL: `http://localhost:${prod}` } },
    // The studio exists only under `next dev`.
    { name: 'studio', testMatch: /studio\.spec/, timeout: 90_000, use: { ...devices['Pixel 7'], baseURL: `http://localhost:${dev}` } },
  ],
  webServer: [
    {
      // The production build runs as the Docker image does.
      command: 'node .next/standalone/server.js',
      env: { PORT: String(prod), HOSTNAME: 'localhost' },
      url: `http://localhost:${prod}`,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npx next dev -p ${dev}`,
      env: { NEXT_TELEMETRY_DISABLED: '1' },
      url: `http://localhost:${dev}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
})
