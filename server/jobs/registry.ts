import { z } from 'zod'
import { defineJob, type JobDef } from './define-job.ts'

// Worker and server code import this file with relative paths: Node runs the worker without the `@/` alias.

// Proves a worker is wired to its queue. It does nothing else.
export const selfCheck = defineJob(
  'self-check',
  z.object({ delayMs: z.number().int().min(0).max(10_000).default(0) }),
  async ({ delayMs }) => {
    console.log('self-check started')
    await new Promise((resolve) => setTimeout(resolve, delayMs))
    console.log('self-check done')
  },
  1,
)

export const jobs: JobDef[] = [selfCheck]
