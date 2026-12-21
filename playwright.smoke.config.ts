import { defineConfig, devices } from '@playwright/test'

const baseURL = process.env.BASE_URL
if (!baseURL) throw new Error('Set BASE_URL to the deployed address, for example BASE_URL=https://onda.example.org')

// Smoke run against a deployed URL. No web server, no build, no local stack.
export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: /smoke\.spec/,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  projects: [{ name: 'smoke', use: { ...devices['Pixel 7'], baseURL } }],
})
