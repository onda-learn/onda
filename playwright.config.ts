import { defineConfig, devices } from '@playwright/test'

const port = 3100

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: `http://localhost:${port}` },
  // The browser band runs at a phone viewport (ADR-0018).
  projects: [{ name: 'phone', use: { ...devices['Pixel 7'] } }],
  webServer: {
    // The production build runs as the Docker image does.
    command: 'node .next/standalone/server.js',
    env: { PORT: String(port), HOSTNAME: 'localhost' },
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
  },
})
