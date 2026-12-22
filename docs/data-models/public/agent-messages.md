---
title: "public.agent_messages"
type: data-model
status: draft
created: 2026-12-22
updated: 2026-12-22
related: [README.md, agent-conversations.md, agent-runs.md, ../../adr/0006-agent-runs.md, ../../adr/0016-json-for-kind-content.md, ../../adr/0022-agent-reply-guardrails.md]
tags: [data-model, agent, messages]
---

# `public.agent_messages`

One finished message of a conversation. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. The browser supplies it for a member's message. |
| `conversation_id` | `uuid` | FK to `public.agent_conversations`. |
| `member_id` | `uuid` | FK to `public.members`. The member the conversation belongs to. |
| `run_id` | `uuid` | FK to `public.agent_runs`. The run that this message started or that wrote it. |
| `role` | `text` | `text` + `CHECK`: `user`, `assistant`, `tool`. |
| `content` | `jsonb` | The message parts, in the AI SDK's message format. |
| `context` | `jsonb` | _Nullable._ Where the member was when they sent it. Shape below. |
| `seq` | `bigint` | System-assigned, unique. Order within the conversation. |
| `created_at` | `timestamptz` | When the server stored the message. |

## `context` shape

Set on a `user` message only.

| Field | Value |
| :--- | :--- |
| `step` | `video`, `quiz`, `summary` or `home`. |
| `position` | _Optional._ The playback time in seconds, on a video. |
| `question_id` | _Optional._ The `id` of the open question, on a quiz. |
| `activity_id` | _Optional._ The `id` of the Video the member is on, on a video step. A tool reads the transcript of that Video. |
| `choice` | _Optional._ The quick choice the member took, such as `hint`. Absent for a typed message. |
| `language` | _Optional._ The member's interface language, `vi` or `en`. The browser sends it with every message. |

## Fixed reply

A reply of the term check ([ADR-0022](../../adr/0022-agent-reply-guardrails.md)) is an `assistant` message whose `content` is one `declined` part. It holds the topic, the language of the matched term and no text, so the interface shows the fixed words in that language.

```json
[{ "type": "declined", "topic": "self_harm", "language": "vi" }]
```

`topic` is `self_harm`, `sexual` or `violence`. `language` is `vi` or `en`, the language of the term in the learner's message. It is absent when the model's own reply matched, and in older rows: the interface language then picks the words. The model is told that the turn was declined, in one fixed English line, and never sees the reader's words for it.

## Constraints

- `unique (seq)`.
- `(conversation_id, member_id)` references one row of `public.agent_conversations`.
- `content` is a JSON array of at most 64 KiB. `context` is a JSON object of at most 1 KiB.
- `context` is `NULL` unless `role = 'user'`.

## CRUD permissions

Profile `self-read/server-write`.

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Server | Per profile. |
| **Read** | Member | Per profile. |
| **Update** | Never | Append-only. |
| **Delete** | Never | Append-only. |

## Notes

- The system stores an assistant message once, when its reply is complete. A reply in progress exists only in the stream ([ADR-0006](../../adr/0006-agent-runs.md)).
- A second submission with the same `id` stores nothing.
- A run that Mây starts alone, for her opening line, stores no `user` message. Its `assistant` message is the only one with text. The tidy-up skips an `assistant` message whose run has no `user` message.
- A reply that the term check stopped is stored as the fixed reply, and so is the reply to a message that holds a listed term. The text that matched is never stored in a reply.
- No admin reads this table.
- An assistant message holds `text` parts and `tool-call` parts. A `tool` message holds one `tool-result` part, whose `output` is `json` or, for a refused call, `error-json`. A loaded skill's body is the result of `load_skill` ([ADR-0024](../../adr/0024-agent-skills.md)).
