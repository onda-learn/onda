---
id: 1
type: story
title: "The worker runs queued jobs"
parent: epic-practice-with-companion
covers: [E04-REQ-01, E04-REQ-02, E04-REQ-03, E04-REQ-04, E04-REQ-05, E04-REQ-06, E04-REQ-07]
okrs: []
invariants: []
context:
  - docs/adr/0001-nextjs-and-supabase.md
  - docs/adr/0006-agent-runs.md
  - docs/adr/0011-database-clients.md
  - docs/adr/0015-cloud-and-self-hosted.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: []
refined: true
hitl: false
risk: high
---

# The worker runs queued jobs

## Description

Onda gets its second process: one Node worker that takes jobs from a pg-boss queue in the installation's own Postgres. This story delivers the process, the queue and the rules every later job relies on. It delivers no agent, no AI call and no screen. The web app keeps working when no worker runs.

## Requirements

- **E04-REQ-01 — Process:** `npm run worker` shall start one Node process that shares the app's code, connects to Postgres through `DATABASE_URL`, starts pg-boss and logs one line when it is ready. A missing or wrong `DATABASE_URL` shall end the process with a clear message and a non-zero exit code.
- **E04-REQ-02 — Job registry:** One module shall list every job kind: its name, a zod schema for its payload, its handler and its retry limit. The worker registers exactly that list. A payload that fails its schema shall never reach a handler.
- **E04-REQ-03 — Enqueue in a transaction:** Server code shall enqueue a job through one function that accepts an open database transaction. A job enqueued in a transaction that rolls back shall not exist. A job enqueued in a transaction that commits shall run.
- **E04-REQ-04 — Failure:** A handler that throws shall be retried up to its limit and then end as failed. The worker shall stay up and take the next job. The log line shall carry the job kind, the job id and the error, never the payload.
- **E04-REQ-05 — Shutdown:** On `SIGTERM` or `SIGINT` the worker shall stop taking jobs, let a running job finish within a fixed limit, and exit with code 0.
- **E04-REQ-06 — Liveness:** An operator shall be able to check from outside the process that a worker is alive, with one documented command or one HTTP endpoint.
- **E04-REQ-07 — Isolation:** The queue's tables shall not be reachable through the Supabase API: an anonymous caller and a signed-in member read and write none of them. No web request shall depend on a running worker.

## Invariants & Boundaries

- Must not add: an AI SDK or any AI call, an agent table, a Realtime channel, a screen, a real job kind beyond what the tests need.
- Must not change an existing migration. A new migration is allowed only if REQ-07 needs one.
- The worker is the only application code that opens a direct Postgres connection, apart from what already does (ADR-0011).
- pg-boss creates and upgrades its own schema at start. It must work on Supabase Cloud and on self-hosted Supabase (ADR-0015): use the direct or session connection, not the transaction pooler.
- Only MIT, Apache-2.0, BSD or ISC packages. State each added package and its license in the hand-back.
- No job kind is registered in production code by this story unless a test needs a harmless one. If one is needed, name it so that it is clearly a self-check.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-01 | Start the worker against the local stack; start it with a wrong URL | Ready line; clear message and non-zero exit | Integration |
| E04-REQ-02 | Enqueue a valid payload and an invalid one | Handler runs once for the valid one; the invalid one fails without a handler call | Unit for the schema gate, integration for the run |
| E04-REQ-03 | Enqueue inside a transaction, roll back; again, commit | No job; then the job completes | Integration |
| E04-REQ-04 | Handler throws on every try; then a second job with a good handler | First job ends failed after its limit; second job completes; log has no payload | Integration |
| E04-REQ-05 | Send `SIGTERM` while a job runs | Job completes, process exits 0, no new job starts | Integration |
| E04-REQ-06 | Run the liveness check with and without a worker | Alive; not alive | Integration |
| E04-REQ-07 | Read and write the queue's tables as anon and as a member through the Supabase client | Refused or not found | Integration |
| E04-REQ-07 | Run the whole existing suite with no worker running | Unit, integration and browser bands pass unchanged | All bands |

Verify: Run `npm run worker` beside `npm run dev`, enqueue the self-check job, and see it complete in the worker's log.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-practice-with-companion/epic-practice-with-companion.md
- decisions — docs/adr/0001-nextjs-and-supabase.md (one Node worker), docs/adr/0006-agent-runs.md (pg-boss)

## Notes

- Docs sync: `CONTRIBUTING.md` (run the worker locally; the deploy section says "one app process" and "There is no worker": correct both and add the worker as an optional second process), `AGENTS.md` command table (`npm run worker`), `.env.example` if a variable is added.
- CI must run the new integration tests.
- No browser test: nothing here needs a browser.
