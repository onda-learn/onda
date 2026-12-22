---
id: 9
type: story
title: "A run calls a real model and streams its reply"
parent: epic-practice-with-companion
covers: [E04-REQ-40, E04-REQ-41, E04-REQ-42, E04-REQ-43, E04-REQ-44, E04-REQ-45]
okrs: []
invariants: [INV-5]
context:
  - docs/adr/0001-nextjs-and-supabase.md
  - docs/adr/0002-access-and-realtime.md
  - docs/adr/0004-agent-runtime.md
  - docs/adr/0006-agent-runs.md
  - docs/adr/0008-model-classes.md
  - docs/adr/0015-cloud-and-self-hosted.md
  - docs/adr/0021-agent-telemetry.md
  - docs/adr/0023-dialogue-model-class.md
  - docs/data-models/public/agent-runs.md
  - docs/data-models/public/agent-run-steps.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: [2]
refined: true
hitl: false
risk: high
---

# A run calls a real model and streams its reply

## Description

Story 4.2 runs an agent against a scripted model and stores the finished reply. This story puts a real provider behind the gateway and lets the member's browser receive the reply while it is written. It adds no screen: story 4.3 connects the conversation screen to what this story delivers.

## Requirements

- **E04-REQ-40 — Provider:** The gateway shall call a model through the Vercel AI SDK and an OpenAI-compatible endpoint. A class setting of the form `openai-compatible:<model id>` selects it. Two settings name the endpoint: its base URL and its key. The key is optional, for a local model. Only the gateway module imports an AI package.
- **E04-REQ-41 — Same contract:** A real call shall fill the same reply as the scripted model: text, the model that answered, input, output and cached input tokens, start, first-token and end times, and the finish reason. It respects the output-token limit and the stop signal. A provider that reports no token count leaves the counts at zero and the run still completes.
- **E04-REQ-42 — Errors:** A provider failure shall become a coded error with no provider text in it. A refused request (bad key, unknown model, invalid request) is not retried and ends the run `failed`. An outage, a timeout or a rate limit is retried within the job's limit. No log line holds a key, a prompt or a reply.
- **E04-REQ-43 — Stream:** While a reply is written, the worker shall send it in small batches over a private Broadcast channel of that run. Each batch carries its order and its text. One last event says how the run ended. A failed send never fails or delays the run.
- **E04-REQ-44 — Who receives:** Only the member who started the run shall receive its channel. Another member, an admin, a suspended member and a signed-out caller receive nothing. No browser can send on the channel.
- **E04-REQ-45 — The record stays the message:** The stream is a view. One function for the browser shall subscribe to a run and yield its text as it arrives, and after a reconnect or a late subscription it shows the stored message once the run has ended. Nothing in this story changes what is stored.

## Invariants & Boundaries

- Must not add: a screen, a settings screen, a tool, a skill loader, the guardrails of ADR-0022, the trace export of ADR-0021, a second provider kind.
- Must not change an existing migration. A new migration is allowed for the channel's access rule.
- The scripted model stays, for tests. With no class set, everything behaves as before.
- Only MIT, Apache-2.0, BSD or ISC packages. State each added package and its license.
- No test calls a real provider. CI calls no model.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-40, 41 | A run against a local fake endpoint that speaks the OpenAI chat-completions stream | A completed run; a step with the fake's model name, token counts and times; the request carried the system text, the messages and the output limit | Integration |
| E04-REQ-41 | The fake sends no usage; the reply exceeds the limit; the member stops midway | Completed with zero counts; `failed` with the limit code; `cancelled` with the partial text | Integration |
| E04-REQ-42 | The fake answers 401, 404, 400; then 500, 429 and a hang | Not retried, `failed` with a refusal code; retried, then `failed` or completed | Integration |
| E04-REQ-42 | Read every log line and stored error of these runs | No key, prompt, reply or provider text | Integration |
| E04-REQ-40 | Search the code | AI packages imported only in the gateway | Lint rule |
| E04-REQ-43, 44 | Subscribe as the owner, another member, an admin, a suspended member and signed-out, then run | The owner gets ordered batches and the end event; the others get nothing; a browser send is refused | Integration |
| E04-REQ-43 | Make every send fail | The run completes with the same stored message | Integration |
| E04-REQ-45 | Subscribe after the run ended; drop the connection midway and rejoin | The stored message, once; no duplicated text | Integration, unit for joining batches |
| Regression | The whole existing suite with no class set | Unit, integration and browser bands pass | All bands |

Verify: Set the base URL to a local OpenAI-compatible model, set `ONDA_MODEL_DIALOGUE`, start the worker, start a run from a test page or script, and watch the batches arrive.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-practice-with-companion/epic-practice-with-companion.md
- built on — story 4.2: `server/agents/gateway.ts`, `server/agents/run.ts`, `public.start_agent_run`

## Notes

- Docs sync: `CONTRIBUTING.md` and `.env.example` for the endpoint settings and how to point Onda at a local model; `docs/data-models/` only if a table changes.
- A manual session with a real endpoint is owed after this story. It is not part of the build.
