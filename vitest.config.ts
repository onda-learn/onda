import { defineConfig } from 'vitest/config'

const alias = { '@': new URL('.', import.meta.url).pathname }

export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: 'unit',
          include: ['**/__tests__/**/*.test.ts'],
          exclude: ['**/node_modules/**', '.next/**', '.claude/**'],
        },
      },
      {
        resolve: { alias },
        test: {
          name: 'integration',
          include: ['**/__integration_tests__/**/*.integration.test.ts'],
          exclude: ['**/node_modules/**', '.next/**', '.claude/**'],
          // The stack is shared and tests keep their rows, so files may run in parallel.
          testTimeout: 30_000,
        },
      },
    ],
  },
})
