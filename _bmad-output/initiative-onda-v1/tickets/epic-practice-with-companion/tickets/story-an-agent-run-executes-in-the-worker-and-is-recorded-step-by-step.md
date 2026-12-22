---
id: 2
type: story
title: "An agent run executes in the worker and is recorded step by step"
parent: epic-practice-with-companion
covers: [E04-REQ-08, E04-REQ-09, E04-REQ-10, E04-REQ-11, E04-REQ-12, E04-REQ-13, E04-REQ-14, E04-REQ-15, E04-REQ-16]
okrs: []
invariants: [INV-5, INV-7]
context:
  - docs/adr/0004-agent-runtime.md
  - docs/adr/0006-agent-runs.md
  - docs/adr/0008-model-classes.md
  - docs/adr/0023-dialogue-model-class.md
  - docs/adr/0010-member-rights.md
  - docs/adr/0011-database-clients.md
  - docs/adr/0018-integration-tests.md
  - docs/adr/0021-agent-telemetry.md
  - docs/adr/0024-agent-skills.md
  - docs/data-models/public/agent-conversations.md
  - docs/data-models/public/agent-messages.md
  - docs/data-models/public/agent-runs.md
  - docs/data-models/public/agent-run-steps.md
  - docs/features/companion.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: [1]
refined: true
hitl: false
risk: high
---

# An agent run executes in the worker and is recorded step by step

## Description

A member's message starts a run. The worker executes it and records what happened. This story builds the tables, the start, the loop and the record, against a scripted model. It calls no real provider, streams nothing, and has no tool, no skill and no screen. Those come in stories 4.9, 4.10 and 4.3.

## Requirements

- **E04-REQ-08 — Tables:** One migration shall create `agent_conversations`, `agent_messages`, `agent_runs` and `agent_run_steps` exactly as their data-model pages state: fields, constraints and access. Each access rule ships with an integration test that acts as an admin, the owning member, another member, a suspended member, a removed member and a signed-out caller.
- **E04-REQ-09 — Start:** One server function shall start a run as the signed-in member. In one database transaction it stores the member's message, creates the conversation when none exists for that member, agent and lesson, creates the run as `queued` and enqueues its job. It returns the run id. Nothing is stored when any part fails.
- **E04-REQ-10 — Start is refused:** The start shall return a defined refusal, and store nothing, when the conversation already has an active run, when the member cannot read the lesson, when the member is not active, when the message is empty or longer than 4,000 characters, or when no model is configured. A second start with the same message id stores nothing and returns the first run.
- **E04-REQ-11 — Agent declaration:** The repository shall hold the agent `may` as a declaration: key, system prompt file, tool list (empty), skill list (empty), a step limit and an output-token limit. The shared safety rules are one file that every agent gets and no agent can omit.
- **E04-REQ-12 — Loop:** The worker shall run a `queued` run: mark it `running`, build the request, call the model of class `dialogue`, store the reply as one `assistant` message and mark the run `completed`. The request holds the shared rules, then the agent's prompt, as system text; the conversation as messages; and the member's `context` as marked untrusted text. The system text is identical for every run of one agent definition.
- **E04-REQ-13 — Steps:** Each model call shall become one `agent_run_steps` row with its class, the model that answered, token counts, cached input tokens, start, first-token and end times, written when the call ends. The run stores the hash of the agent's definition. No step, log line or error holds message text.
- **E04-REQ-14 — Model gateway:** One module shall be the only way to call a model. It resolves a class to a model through settings, with the fallback order of ADR-0008 and ADR-0023. This story ships a scripted model behind it, used by tests and selectable only outside production. No AI package is installed.
- **E04-REQ-15 — Stop, failure and retry:** A member shall be able to request a stop of their own run; the run then ends `cancelled`, and the text produced so far, if any, is stored as the assistant message. A model error is retried up to the job's limit, a retry repeats no step that is already recorded, and the run then ends `failed` with an error code. A run whose worker stopped sending heartbeats is retried, then marked `failed`. A run that exceeds a limit of its declaration ends `failed`.
- **E04-REQ-16 — Nothing changes for learners:** With no model configured, every existing screen and test shall behave as before. The start reports that no model is configured, and one server function tells a caller whether one is.

## Invariants & Boundaries

- A conversation, its messages and its runs are readable by their member only. No admin, and no other member, reads them through any route.
- The member's id comes from the session, never from an argument.
- The run acts with the member's rights when it reads Onda data. Only the bookkeeping of runs and steps uses a privileged client, as ADR-0011 allows for server writes.
- Must not add: an AI SDK or provider package, a Broadcast channel, a tool, a skill loader, a screen, a settings screen, the guardrails of ADR-0022, the export of ADR-0021.
- Must not change an existing migration or an existing table.
- The system prompt of `may` in this story is a short placeholder in English. Its real text is written in story 4.6.
- Settings for model classes are environment variables in this story. A settings screen is a later story.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-08 | Each of the six callers reads and writes each table through the Supabase client | The owning member reads their rows; every other caller reads none; no caller writes | Integration |
| E04-REQ-08 | Break each constraint of the four pages | Refused | Integration |
| E04-REQ-09 | Start a run; make the enqueue fail | Message, conversation, run and job exist; then none of them exist | Integration |
| E04-REQ-10 | Each refusal case; the same message id twice | The defined refusal and no new row; the first run id | Integration |
| E04-REQ-11, 12 | Run with the scripted model, twice | An assistant message, run `completed`; identical system text on both runs; `context` inside untrusted markers | Integration, unit for request building |
| E04-REQ-13 | Inspect the steps and logs of a run | One step with every measurement; a definition hash on the run; the message text appears in no step and no log line | Integration |
| E04-REQ-14 | Resolve each class with every combination of set and unset settings | The model of the next stronger class; a defined error when none resolves | Unit |
| E04-REQ-14 | Search the code | No import of an AI package; model calls only through the gateway | Lint rule |
| E04-REQ-15 | Stop a run midway; a model that fails every time; a model that fails once; a run with a stale heartbeat; a reply over the token limit | `cancelled` with the partial text; `failed` with a code after the limit; `completed` with one model-call step; retried then `failed`; `failed` | Integration |
| E04-REQ-16 | Run the whole existing suite with no model configured | Unit, integration and browser bands pass unchanged | All bands |

Verify: With the scripted model selected, start a run from a test and read the assistant message, the completed run and its one step.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-practice-with-companion/epic-practice-with-companion.md
- contracts — docs/data-models/public/agent-*.md
- decisions — ADR-0004, 0006, 0008, 0011, 0021 (decisions 1 to 5 only), 0023, 0024 (decisions 12 and 13 only)

## Notes

- Docs sync: mark the four table pages and the schema index as Built; `docs/data-models/README.md`; `CONTRIBUTING.md` and `.env.example` for the new variables; `server/sqlstates.ts` if a custom SQLSTATE is added.
- No browser test: nothing here needs a browser.
