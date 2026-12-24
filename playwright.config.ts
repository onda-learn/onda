import { defineConfig, devices } from '@playwright/test'

const prod = 3100
const dev = 3101
// The journey with Mây runs its own copy of the production build, a worker and a fake model. Only that copy has a model
// configured, so no other test sees the invitation.
const mayApp = 3102
const model = 3103
const visual = !!process.env.ONDA_VISUAL
const mayEnv = {
  ONDA_MODEL_DIALOGUE: 'openai-compatible:fake-model',
  ONDA_MODEL_TOOL_HEAVY: 'openai-compatible:fake-model',
  ONDA_MODEL_BASE_URL: `http://127.0.0.1:${model}/v1`,
}

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  // CI uploads test-results/, so a failure can be opened with `pnpm exec playwright show-trace`.
  use: { trace: 'on-first-retry' },
  // The browser band runs at a phone viewport (ADR-0018).
  projects: [
    {
      name: 'phone',
      testIgnore: /studio\.spec|smoke\.spec|may\.spec|may-memory\.spec|draft-editor\.spec/,
      use: { ...devices['Pixel 7'], baseURL: `http://localhost:${prod}` },
    },
    {
      name: 'may',
      testMatch: /may(-memory)?\.spec|draft-editor\.spec/,
      use: { ...devices['Pixel 7'], baseURL: `http://localhost:${mayApp}` },
    },
    // The look check of the studio mocks runs on request only (CONTRIBUTING.md). The studio exists only under `next dev`.
    ...(visual
      ? [
          {
            name: 'studio',
            testMatch: /visual-studio\.spec/,
            timeout: 90_000,
            use: { ...devices['Pixel 7'], baseURL: `http://localhost:${dev}` },
          },
        ]
      : []),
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
      command: 'node tests/support/fake-model-server.ts',
      env: { FAKE_MODEL_PORT: String(model) },
      wait: { stdout: /fake model ready/ },
    },
    {
      command: 'node .next/standalone/server.js',
      env: { PORT: String(mayApp), HOSTNAME: 'localhost', ...mayEnv },
      url: `http://localhost:${mayApp}`,
      reuseExistingServer: !process.env.CI,
    },
    // The worker takes the run from the queue and calls the fake model.
    { command: 'node server/worker/main.ts', env: mayEnv, wait: { stdout: /worker ready/ } },
    ...(visual
      ? [
          {
            command: `pnpm exec next dev -p ${dev}`,
            env: { NEXT_TELEMETRY_DISABLED: '1' },
            url: `http://localhost:${dev}`,
            reuseExistingServer: !process.env.CI,
            timeout: 120_000,
          },
        ]
      : []),
  ],
})
