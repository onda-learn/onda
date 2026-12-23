---
title: "public.agent_run_steps"
type: data-model
status: draft
created: 2026-12-22
updated: 2026-12-23
related: [README.md, agent-runs.md, ../../adr/0006-agent-runs.md, ../../adr/0008-model-classes.md, ../../adr/0021-agent-telemetry.md, ../../adr/0022-agent-reply-guardrails.md, ../../adr/0024-agent-skills.md]
tags: [data-model, agent, steps]
---

# `public.agent_run_steps`

One recorded step of a run: a model call, a tool call, a skill load or a term check. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `run_id` | `uuid` | _Nullable._ FK to `public.agent_runs`. Empty on the model call of a member's tidy-up, which has no run. |
| `member_id` | `uuid` | _Nullable._ FK to `public.members`. Set exactly when `run_id` is empty: the member whose conversations the tidy-up read. |
| `position` | `integer` | Order within the run, from 1. |
| `kind` | `text` | `text` + `CHECK`: `model_call`, `tool_call`, `skill_load`, `term_check`. |
| `key` | `text` | _Nullable._ The tool key or the skill name. |
| `effect_key` | `text` | _Nullable._ Set on a step that changes data, so that a repeat has no second effect. |
| `model_class`, `model` | `text` | _Nullable._ The class asked for and the model that answered. |
| `input_tokens`, `output_tokens`, `cached_input_tokens` | `integer` | _Nullable._ Token counts of a model call. |
| `content_hash` | `text` | _Nullable._ Hash of the skill body that was loaded. |
| `verdict` | `text` | _Nullable._ `text` + `CHECK`: `clean`, `flagged`. |
| `topic` | `text` | _Nullable._ The topic of a flagged step. |
| `error_code` | `text` | _Nullable._ Set when the step failed. |
| `started_at`, `first_token_at`, `ended_at` | `timestamptz` | When the call started, sent its first token and ended. `first_token_at` is _nullable_. |
| `created_at` | `timestamptz` | When the server stored the step. |

## Constraints

- `unique (run_id, position)`.
- `run_id` is empty exactly when `member_id` is set, and then `kind = 'model_call'`.
- `unique (effect_key)`.
- `model_class` and `model` are set exactly when `kind = 'model_call'`.
- `key` is set exactly when `kind` is `tool_call` or `skill_load`.
- `content_hash` is set exactly when `kind = 'skill_load'`.
- `topic` is set exactly when `verdict = 'flagged'`.
- No column holds message text, a tool argument or a tool result.

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Server | When a step finishes. |
| **Read** | Operator | From the database. No API role reads this table. |
| **Update** | Never | Append-only. |
| **Delete** | Never | Append-only. |

## Notes

- The tidy-up of [ADR-0027](../../adr/0027-companion-memory.md) records its one model call per pass with `member_id`, `model_class = 'light'` and `position = 1`.
- A retry of a run skips the steps this table already holds ([ADR-0006](../../adr/0006-agent-runs.md)).
- Every measurement of a call lives here, and an exported span is built from one row ([ADR-0021](../../adr/0021-agent-telemetry.md)).
- A `term_check` step exists only when a term matched, with `verdict = 'flagged'` and the topic. The run is then flagged ([agent_runs](agent-runs.md)). A clean text records no step.
- A call to the image model ([ADR-0036](../../adr/0036-image-model.md)) is a `model_call` step with `model_class = 'image'` and the image model as `model`. It has no token counts. The prompt is not stored.
- A member never reads a step.
