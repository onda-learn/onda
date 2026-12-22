---
title: "public.agent_runs"
type: data-model
status: draft
created: 2026-12-22
updated: 2026-12-22
related: [README.md, agent-conversations.md, agent-run-steps.md, ../../adr/0006-agent-runs.md, ../../adr/0021-agent-telemetry.md, ../../adr/0024-agent-skills.md]
tags: [data-model, agent, runs]
---

# `public.agent_runs`

One execution of an agent for one member message. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `conversation_id` | `uuid` | FK to `public.agent_conversations`. |
| `member_id` | `uuid` | FK to `public.members`. The member who started the run. |
| `agent_key` | `text` | The key of the agent's declaration. |
| `definition_hash` | `text` | Hash of the agent's definition that this run used. |
| `entry_skill` | `text` | _Nullable._ The skill that the entry point named. |
| `status` | `text` | `text` + `CHECK`: `queued`, `running`, `waiting`, `completed`, `failed`, `cancelled`. Default `queued`. |
| `error_code` | `text` | _Nullable._ Set when `status = 'failed'`. |
| `is_flagged` | `boolean` | Default `false`. `true` when a step of the run is flagged. |
| `cancel_requested_at` | `timestamptz` | _Nullable._ When the member asked to stop the run. |
| `heartbeat_at` | `timestamptz` | _Nullable._ The last sign of life from the worker. |
| `started_at`, `finished_at` | `timestamptz` | _Nullable._ When the worker took the run, and when the run ended. |
| `created_at`, `updated_at` | Multiple | Audit fields. |

## Constraints

- At most one row for each `conversation_id` has `status` in `queued`, `running`, `waiting`.
- `(conversation_id, member_id)` references one row of `public.agent_conversations`.
- `finished_at` is set exactly when `status` is `completed`, `failed` or `cancelled`.
- `error_code` is set exactly when `status = 'failed'`.

## CRUD permissions

Profile `self-read/server-write`.

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Server | In one write with the member's message and the job. |
| **Read** | Member | Per profile. |
| **Update** | Server | Per profile. |
| **Delete** | Never | No removal is defined. |

## Notes

- [ADR-0006](../../adr/0006-agent-runs.md) holds the steps between the status values and who may take them.
- The run's steps are its timeline. The table has no transition log.
- `definition_hash` ties a run to the exact prompt behind it ([ADR-0024](../../adr/0024-agent-skills.md)).
- A member starts a run with `public.start_agent_run()`, `public.start_agent_opener()` or `public.start_first_meeting()`, and asks to stop one with `public.request_agent_run_stop()`. Each acts for the signed-in member only. `start_agent_run()` takes an optional skill name, stores it as `entry_skill`, and refuses a name over 64 characters. The worker fails the run when the agent does not list the skill.
- `public.start_agent_opener(agent_key, definition_hash, time_zone, entry_skill)` starts a run with no member message, for an agent's opening line. It works only in the member's own conversation that belongs to no lesson, and returns the run's id, or null when nothing is due. It starts a run when the conversation has a message, no run is open, and the last message is from an earlier day in `time_zone`. It locks the conversation row, so two callers start one run. The agent's reply is stored as an `assistant` message, which is why a second call on the same day finds a message of today and starts nothing. Such a run has no `user` message with its `id` as `run_id`.
- `public.start_first_meeting(agent_key, definition_hash, entry_skill)` starts the greeting of the first meeting. It creates the member's conversation outside lessons and the run in one write, and returns the run's id, or null when the member is not new. A member is new when no such conversation exists and no `public.activity_progress` row is theirs. The insert of the conversation, under its unique key, is the claim: two callers start one run, and a member whose greeting failed or was skipped finds the row and gets nothing. The run has no `user` message, and the worker queues no tidy-up for it.
