import { defineConfig } from 'vitest/config'

const alias = { '@': new URL('.', import.meta.url).pathname }
const exclude = ['**/node_modules/**', '.next/**', '.claude/**']

// A test that runs a worker takes jobs from the one shared queue, so it must not overlap another one. The indexing job
// reads every published lesson and replaces the pieces of those another model made, so it must not overlap a test that
// writes lessons or pieces either.
const workerTests = [
  'server/jobs/__integration_tests__/worker.integration.test.ts',
  'server/agents/__integration_tests__/run.integration.test.ts',
  'server/agents/__integration_tests__/model-stream.integration.test.ts',
  'server/agents/__integration_tests__/tools.integration.test.ts',
  'server/agents/__integration_tests__/author.integration.test.ts',
  'server/agents/__integration_tests__/guardrails.integration.test.ts',
  'server/agents/__integration_tests__/find-in-lessons.integration.test.ts',
  'server/agents/__integration_tests__/tidy-up-queue.integration.test.ts',
  'server/agents/__integration_tests__/journal.integration.test.ts',
  'server/agents/__integration_tests__/memories.integration.test.ts',
  'server/agents/__integration_tests__/opener.integration.test.ts',
  'features/companion/__integration_tests__/home-conversation.integration.test.ts',
  'features/companion/__integration_tests__/may-memory.integration.test.ts',
  'server/lessons/__integration_tests__/index-lessons.integration.test.ts',
  'server/lessons/__integration_tests__/search-lessons.integration.test.ts',
  'evals/__integration_tests__/eval.integration.test.ts',
  // These three write or sign in to the seed accounts: seeding again while another file signs in fails that sign-in.
  'features/access/services/__integration_tests__/member-service.integration.test.ts',
  'features/learning/services/__integration_tests__/lesson-reads.integration.test.ts',
  'supabase/__integration_tests__/seed-content.integration.test.ts',
]

export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: 'unit',
          include: ['**/__tests__/**/*.test.ts'],
          exclude,
        },
      },
      {
        resolve: { alias },
        test: {
          name: 'integration',
          include: ['**/__integration_tests__/**/*.integration.test.ts'],
          exclude: [...exclude, ...workerTests],
          // The stack is shared and tests keep their rows, so files may run in parallel.
          testTimeout: 30_000,
          sequence: { groupOrder: 1 },
        },
      },
      {
        resolve: { alias },
        test: {
          name: 'integration-worker',
          include: workerTests,
          exclude,
          // One file at a time, after the other integration files: no other file is then producing jobs.
          fileParallelism: false,
          testTimeout: 30_000,
          sequence: { groupOrder: 2 },
        },
      },
    ],
  },
})
