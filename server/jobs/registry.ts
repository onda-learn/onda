import { z } from 'zod'
import { failRun, runAgent } from '../agents/run.ts'
import { TIDY_UP_JOB, tidyUp } from '../agents/tidy-up.ts'
import { indexLessons } from '../lessons/index-lessons.ts'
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

const runPayload = z.object({ runId: z.uuid() })

// Receives a run whose worker was lost and whose retries are spent, so the run does not stay `running`.
export const agentRunLost = defineJob(
  'agent-run-lost',
  runPayload,
  ({ runId }, { sql }) => failRun(sql, runId, 'worker_lost'),
  0,
)

// Two retries, so a run has three attempts. A worker that sends no heartbeat for 30 seconds is lost. A member waits for
// the reply, so an idle worker looks twice a second.
export const agentRun = defineJob(
  'agent-run',
  runPayload,
  ({ runId }, { sql, retryCount, retryLimit }) => runAgent(sql, runId, { retryCount, retryLimit }),
  2,
  {
    heartbeatSeconds: 30,
    pollingSeconds: 0.5,
    deadLetter: agentRunLost,
  },
)

// Looks every five minutes for a published lesson with no pieces, or pieces of another embedding model. It never retries
// itself: the next run does. A lesson that fails is logged and left for that run.
export const indexLessonsJob = defineJob(
  'index-lessons',
  z.object({}),
  async (_payload, { sql }) => void (await indexLessons(sql)),
  0,
  { cron: '*/5 * * * *' },
)

// Tidies the memory of one member after a conversation with Mây (ADR-0027). It starts 30 minutes after the last run: the
// queue holds one waiting job for each member, and a new run moves it later. It acts as the member.
export const tidyUpJob = defineJob(
  TIDY_UP_JOB,
  z.object({ memberId: z.uuid() }),
  ({ memberId }, { sql }) => tidyUp(sql, memberId),
  2,
  { policy: 'short' },
)

export const jobs: JobDef[] = [selfCheck, agentRun, indexLessonsJob, tidyUpJob]
