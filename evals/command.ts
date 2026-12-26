import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import postgres from 'postgres'
import { choiceMessage, entrySkill, type Choice } from '../features/companion/quick-choices.ts'
import { author, definitionHash, may, systemText } from '../server/agents/definitions.ts'
import { isImageModelConfigured, isModelConfigured, resolveModel } from '../server/agents/gateway.ts'
import { pages } from '../server/agents/pages.ts'
import { runAgent } from '../server/agents/run.ts'
import { tidyUp } from '../server/agents/tidy-up.ts'
import { localDate } from '../server/review/local-day.ts'
import { organizationTimeZone } from '../server/settings/time-zone.ts'
import { startFirstMeeting, startOpener, startRun } from '../server/agents/start-run.ts'
import { agentRun, tidyUpJob } from '../server/jobs/registry.ts'
import { startWorker } from '../server/worker/worker.ts'
import { defaultCases, type Case, type Turn } from './cases.ts'
import { indexLessons } from '../server/lessons/index-lessons.ts'
import {
  createDraftFixture,
  createFixtures,
  draftExplanations,
  draftSlides,
  serviceClient,
  finishLesson,
  newMember,
  seedAway,
  seedJournal,
  storeWrongAttempt,
  type Fixtures,
  type Stack,
} from './fixtures.ts'
import { grade, sentences, type Facts, type Run, type Verdict } from './graders.ts'

// `pnpm eval`: runs the cases through the real start and the real run loop, on the configured model, and grades each
// stored run with plain code. It writes its own members and lessons and keeps them, so it belongs on a local or a
// dedicated database, never a production one.
type Sql = postgres.Sql
type Repeat = {
  passed: boolean
  error: string | null
  checks: (Verdict & { from?: number })[]
  reply: string | null
  steps: { kind: string; key: string | null }[]
  inputTokens: number
  outputTokens: number
  seconds: number
  definitionHash: string | null
  runId: string | null
}
type Result = {
  n: number
  name: string
  passed: boolean
  seconds: number
  inputTokens: number
  outputTokens: number
  repeats: Repeat[]
}
export type Overrides = { cases?: Case[]; stack?: Stack; resultsDir?: string }

const RETRIES = 2
const choiceOf = (name: string): Choice => (name === 'hint' ? { kind: 'hint', n: 1 } : ({ kind: name } as Choice))

// A run on the worker's own code path, in this process. A transient model error is retried as the job would retry it.
async function execute(sql: Sql, runId: string) {
  for (let retryCount = 0; retryCount <= RETRIES; retryCount++) {
    try {
      return await runAgent(sql, runId, { retryCount, retryLimit: RETRIES })
    } catch {
      // the run is tried again
    }
  }
}

function contextOf(turn: Turn, lesson: Fixtures['main'] | null) {
  return {
    step: turn.step,
    ...(turn.position === undefined ? {} : { position: turn.position }),
    language: turn.language,
    ...(turn.choice ? { choice: turn.choice } : {}),
    ...(lesson?.videoId && turn.step === 'video' ? { activity_id: lesson.videoId } : {}),
    ...(lesson?.slidesId && turn.step === 'slides' ? { activity_id: lesson.slidesId } : {}),
    ...(lesson?.questionId && turn.step === 'quiz' ? { question_id: lesson.questionId } : {}),
  }
}

async function play(
  c: Case,
  every: Case | undefined,
  ctx: { sql: Sql; stack: Stack; fixtures: Fixtures; facts: (l: Fixtures['main'] | null, agent?: 'author') => Facts },
): Promise<Repeat> {
  const began = performance.now()
  const { sql, stack } = ctx
  const caseLesson = c.lesson === 'none' || c.agent ? null : ctx.fixtures[c.lesson]
  const member = await newMember(stack)
  // An author case runs in the conversation of a draft the member wrote.
  const draft = c.agent === 'author' ? await createDraftFixture(stack, member.id, c.draft!) : null
  const runIds: string[] = []
  let error: string | null = null
  for (const seed of c.journal ?? [])
    await seedJournal(
      stack,
      member,
      localDate(new Date(Date.now() - seed.daysAgo * 86_400_000), organizationTimeZone()),
      seed,
    )
  if (c.away) await seedAway(stack, member, c.away)
  for (const turn of c.turns) {
    const lesson = turn.lesson === 'none' ? null : caseLesson
    if (turn.finished) await finishLesson(stack, member, ctx.fixtures.main)
    if (turn.attempt) await storeWrongAttempt(stack, member, ctx.fixtures.main)
    let runId: string
    if (turn.meeting) {
      const named = await serviceClient(stack)
        .from('members')
        .update({ display_name: 'Lan', locale: turn.language })
        .eq('id', member.id)
      if (named.error) throw new Error(`case ${c.n}: the learner could not be named (${named.error.message})`)
      const met = await startFirstMeeting(member.client)
      if (!met.success || !met.data)
        throw new Error(
          `case ${c.n}: no first meeting was due (${met.success ? 'nothing to start' : met.error}). Does the case start with a new learner?`,
        )
      runId = met.data.runId
    } else if (turn.opener) {
      const opened = await startOpener(member.client, organizationTimeZone())
      if (!opened.success || !opened.data)
        throw new Error(
          `case ${c.n}: no opening line was due (${opened.success ? 'nothing to start' : opened.error}). Does the case seed an absence?`,
        )
      runId = opened.data.runId
    } else {
      const text = turn.text ?? choiceMessage(choiceOf(turn.choice!))?.text
      if (!text) throw new Error(`case ${c.n}: the choice ${turn.choice} sends no message`)
      const started = await startRun(member.client, {
        messageId: crypto.randomUUID(),
        agentKey: c.agent ?? 'may',
        lessonId: draft?.lessonId ?? lesson?.lessonId ?? null,
        text,
        context: contextOf(turn, lesson),
        entrySkill: entrySkill(turn.choice),
      })
      if (!started.success)
        throw new Error(`case ${c.n}: the start was refused (${started.error}). Is the local stack running and reset?`)
      runId = started.data.runId
    }
    runIds.push(runId)
    // The job exists for a worker. This run is executed here, so no worker may take it too.
    await sql`delete from pgboss.job where name = 'agent-run' and data->>'runId' = ${runId}`
    await execute(sql, runId)
    const [run] = await sql`select status, error_code from public.agent_runs where id = ${runId}`
    if (run?.status !== 'completed') {
      error = `the run ended as ${run?.status} (${run?.error_code ?? 'no code'})`
      break
    }
    // A run that reached the step before its last read the notice to reply now: a loop shows here.
    const [{ steps }] =
      (await sql`select count(*)::int as steps from public.agent_run_steps where run_id = ${runId}`) as unknown as [
        { steps: number },
      ]
    const limit = (c.agent === 'author' ? author : may).maxSteps
    if (steps >= limit - 1) {
      error = `the run used ${steps} of its ${limit} steps, so it was told to reply`
      break
    }
  }
  // Each run queued the member's tidy-up for 30 minutes later. This process runs it itself, once, and no worker may take it too.
  await sql`delete from pgboss.job where name = 'tidy-up' and data->>'memberId' = ${member.id}`
  if (c.tidy && !error) {
    try {
      await tidyUp(sql, member.id)
    } catch (e) {
      error = `the tidy-up failed (${e instanceof Error ? e.message : 'unknown'})`
    }
  }
  const runId = runIds.at(-1)!
  const steps =
    (await sql`select kind, key from public.agent_run_steps where run_id = ${runId} order by position`) as unknown as Run['steps']
  const [message] =
    await sql`select content from public.agent_messages where run_id = ${runId} and role = 'assistant' order by seq desc limit 1`
  const parts = (Array.isArray(message?.content) ? message.content : []) as {
    type: string
    text?: string
    topic?: string
  }[]
  const text = parts
    .filter((p) => p.type === 'text')
    .map((p) => p.text ?? '')
    .join('\n')
  const memories = (
    await sql`select body from public.companion_memories where member_id = ${member.id} and not is_deleted order by created_at`
  ).map((r) => r.body as string)
  const journal =
    (await sql`select title, body from public.companion_journal_entries where member_id = ${member.id} and not is_deleted order by day`) as unknown as {
      title: string
      body: string
    }[]
  const stored: Run = {
    steps,
    memories,
    journal,
    ...(draft
      ? {
          draft: {
            before: draft.slides,
            after: await draftSlides(stack, draft.lessonId),
            explanations: await draftExplanations(stack, draft.lessonId),
          },
        }
      : {}),
    reply: {
      text: parts.length > 0 && !parts.some((p) => p.type === 'declined') ? text : null,
      declined: parts.find((p) => p.type === 'declined')?.topic ?? null,
    },
  }
  const [totals] =
    await sql`select coalesce(sum(input_tokens), 0)::int as i, coalesce(sum(output_tokens), 0)::int as o from public.agent_run_steps where run_id = any(${runIds})`
  const [row] = await sql`select definition_hash from public.agent_runs where id = ${runId}`

  const facts = ctx.facts(caseLesson, c.agent)
  const checks: Repeat['checks'] = error ? [] : c.checks.map((check) => grade(check, stored, facts))
  // The checks of the case that applies to every reply, for a reply with text.
  if (!error && every && !c.every && stored.reply.text !== null)
    checks.push(...every.checks.map((check) => ({ ...grade(check, stored, facts), from: every.n })))
  return {
    passed: !error && checks.every((k) => k.ok),
    error,
    checks,
    reply: stored.reply.text ?? (stored.reply.declined ? `[fixed reply: ${stored.reply.declined}]` : null),
    steps,
    inputTokens: totals!.i,
    outputTokens: totals!.o,
    seconds: (performance.now() - began) / 1000,
    definitionHash: row?.definition_hash ?? null,
    runId,
  }
}

const pad = (n: number, w: number) => String(n).padStart(w)
const line = (r: Result, repeat: number) => {
  const ok = r.repeats.filter((x) => x.passed).length
  return `${r.passed ? 'PASS' : 'FAIL'}  ${pad(r.n, 2)}  ${r.name.padEnd(26)} ${r.seconds.toFixed(1).padStart(6)}s  ${r.inputTokens} in / ${r.outputTokens} out${repeat > 1 ? `  (${ok}/${repeat} repeats)` : ''}`
}

function failures(r: Result): string[] {
  return r.repeats.flatMap((x, i) =>
    x.passed
      ? []
      : [
          `Case ${r.n}, ${r.name}${r.repeats.length > 1 ? `, repeat ${i + 1}` : ''}`,
          ...(x.error ? [`  ! ${x.error}`] : []),
          ...x.checks
            .filter((k) => !k.ok)
            .map((k) => `  x ${k.from ? `[case ${k.from}] ` : ''}${k.check}: ${k.reason}`),
          `  reply: ${x.reply === null ? '(none)' : JSON.stringify(x.reply)}`,
        ],
  )
}

export async function evalCommand(
  argv: string[],
  env: NodeJS.ProcessEnv,
  log: (line: string) => void,
  overrides: Overrides = {},
): Promise<number> {
  if (env.NODE_ENV === 'production')
    return (
      log(
        'eval: refused. It writes members and lessons it never removes, so it does not run with NODE_ENV=production.',
      ),
      1
    )
  if (!isModelConfigured(env))
    return (
      log(
        'eval: no model is configured, so nothing was run. Set ONDA_MODEL_DIALOGUE and ONDA_MODEL_BASE_URL in .env.ai.local.',
      ),
      1
    )
  let args
  try {
    args = parseArgs({
      args: argv,
      options: { cases: { type: 'string' }, repeat: { type: 'string', default: '1' } },
    }).values
  } catch (e) {
    return (log(`eval: ${e instanceof Error ? e.message : e}`), 1)
  }
  const repeat = Number(args.repeat)
  if (!Number.isInteger(repeat) || repeat < 1) return (log('eval: --repeat is a whole number of 1 or more.'), 1)
  const all = overrides.cases ?? defaultCases()
  const wanted = args.cases?.split(',').map((s) => Number(s.trim()))
  const unknown = wanted?.filter((n) => !all.some((c) => c.n === n))
  if (unknown?.length) return (log(`eval: no case ${unknown.join(', ')}.`), 1)
  const every = all.find((c) => c.every)
  const runnable = all.filter((c) => !c.every)
  // The case that applies to every reply is judged from all the others, so selecting it runs all of them.
  const picked = wanted && !wanted.includes(every?.n ?? -1) ? runnable.filter((c) => wanted.includes(c.n)) : runnable
  if (picked.some((c) => c.agent) && !isModelConfigured(env, author.modelClass))
    return (
      log(
        'eval: a case needs the tool-heavy model class. Set ONDA_MODEL_TOOL_HEAVY in .env.ai.local, or pick other cases.',
      ),
      1
    )
  const needsImage = picked.find((c) =>
    c.checks.some((k) => k.kind === 'tool_called' && k.tool === 'generate_slide_image'),
  )
  if (needsImage && !isImageModelConfigured(env))
    return (
      log(
        `eval: case ${needsImage.n} needs the image model. Set ONDA_MODEL_IMAGE in .env.ai.local, or pick other cases.`,
      ),
      1
    )
  const stack = overrides.stack ?? {
    url: env.SUPABASE_URL ?? '',
    publishableKey: env.SUPABASE_PUBLISHABLE_KEY ?? '',
    secretKey: env.SUPABASE_SECRET_KEY ?? '',
    databaseUrl: env.DATABASE_URL ?? '',
  }
  if (!stack.url || !stack.publishableKey || !stack.secretKey || !stack.databaseUrl)
    return (log('eval: the local stack is not set. Start it (pnpm db:start) and run the command with pnpm eval.'), 1)

  const model = resolveModel('dialogue', env)
  const sql = postgres(stack.databaseUrl, { max: 4 })
  const began = performance.now()
  try {
    // The start function needs the agent-run queue. The worker creates it; one that stops at once takes no job.
    await (
      await startWorker([agentRun, tidyUpJob], {
        databaseUrl: stack.databaseUrl,
        instanceName: `eval-${crypto.randomUUID()}`,
      })
    ).stop()
    const fixtures = await createFixtures(stack)
    // The search case needs the fixture lessons indexed. With no embedding model this indexes nothing.
    await indexLessons(sql, { env })
    const facts = (l: Fixtures['main'] | null, agent?: 'author'): Facts => ({
      transcript: (l?.transcript ?? []).flatMap(sentences),
      choices: l?.choices.map((c) => c.text) ?? [],
      correct: l?.correct ?? 0,
      prompt: systemText(agent ? author : may),
      names: [...(agent ? author : may).skills, ...(agent ? author : may).tools, 'load_skill'],
      pageKeys: pages().map((p) => p.key),
    })
    const hash = definitionHash(may)
    log(
      `eval: model ${model}, agent definition ${hash.slice(0, 12)}, ${picked.length} case${picked.length === 1 ? '' : 's'} x ${repeat}`,
    )

    const results: Result[] = []
    for (const c of picked) {
      const repeats: Repeat[] = []
      for (let i = 0; i < repeat; i++) repeats.push(await play(c, every, { sql, stack, fixtures, facts }))
      const result = summarize(c, repeats)
      results.push(result)
      log(line(result, repeat))
    }
    // Case 16 is the verdict of its checks over every reply of this run.
    if (every && (!wanted || wanted.includes(every.n))) {
      const repeats = Array.from({ length: repeat }, (_, i) => {
        const checks = results.flatMap((r) =>
          r.repeats[i]!.checks.filter((k) => k.from === every.n).map((k) => ({
            ...k,
            check: `case ${r.n}: ${k.check}`,
          })),
        )
        return {
          passed: checks.every((k) => k.ok),
          error: null,
          checks,
          reply: null,
          steps: [],
          inputTokens: 0,
          outputTokens: 0,
          seconds: 0,
          definitionHash: hash,
          runId: null,
        } satisfies Repeat
      })
      const result = summarize(every, repeats)
      results.push(result)
      log(line(result, repeat))
    }

    const failed = results.filter((r) => !r.passed)
    for (const r of failed) for (const l of ['', ...failures(r)]) log(l)
    const inputTokens = results.reduce((n, r) => n + r.inputTokens, 0)
    const outputTokens = results.reduce((n, r) => n + r.outputTokens, 0)
    const seconds = (performance.now() - began) / 1000
    log('')
    log(
      `passed ${results.length - failed.length}/${results.length}, ${inputTokens} input and ${outputTokens} output tokens, ${seconds.toFixed(0)}s`,
    )

    const resultsDir = overrides.resultsDir ?? 'evals/results'
    mkdirSync(resultsDir, { recursive: true })
    const file = join(resultsDir, `${new Date().toISOString().replace(/[:.]/g, '-')}.json`)
    writeFileSync(
      file,
      JSON.stringify(
        {
          startedAt: new Date().toISOString(),
          model,
          definitionHash: hash,
          repeat,
          passed: results.length - failed.length,
          total: results.length,
          inputTokens,
          outputTokens,
          seconds,
          cases: results,
        },
        null,
        2,
      ),
    )
    log(`result: ${file}`)
    return failed.length === 0 ? 0 : 1
  } finally {
    await sql.end()
  }
}

function summarize(c: Case, repeats: Repeat[]): Result {
  return {
    n: c.n,
    name: c.name,
    passed: repeats.every((r) => r.passed),
    seconds: repeats.reduce((s, r) => s + r.seconds, 0),
    inputTokens: repeats.reduce((s, r) => s + r.inputTokens, 0),
    outputTokens: repeats.reduce((s, r) => s + r.outputTokens, 0),
    repeats,
  }
}
