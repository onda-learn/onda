---
title: "ADR-0004: Run agents through one guarded runtime"
type: adr
id: ADR-0004
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-20
updated: 2026-12-22
related: [README.md, 0001-nextjs-and-supabase.md, 0002-access-and-realtime.md, 0006-agent-runs.md, 0007-document-ingestion.md, 0008-model-classes.md]
tags: [ai, agents, tools, skills, byok]
---

# ADR-0004: Run agents through one guarded runtime

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-20.

[ADR-0029](0029-worker-database-access.md) states how a tool acts as the member, for decision 7.

[ADR-0008](0008-model-classes.md) replaces decisions 9 and 10: each kind of work has a model class, and settings map a class to a model.

## Context

Onda v1 has two agents. An authoring agent drafts lessons from documents, and a coach answers questions and runs review dialogues. The coach supports one learner. It does not assess people for a manager.

- Both agents call typed functions in Onda's own code. Neither needs a shell or a file system.
- Each organization brings its own key or a local model.
- Documents and chat text can contain instructions that try to redirect a model.

This record covers how an agent is built and what it may call. [ADR-0006](0006-agent-runs.md) covers how a run executes. [ADR-0007](0007-document-ingestion.md) covers the knowledge it searches.

## Decision drivers

1. An agent must never do or read more than its member can.
2. A new agent must be a declaration, not a new integration.
3. A change of provider must not change agent code.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Own loop on the Vercel AI SDK** | Each model call and tool call is a separate step that Onda can check, record and retry | The project maintains the loop |
| The SDK's built-in tool loop | Less code | Tools run inside one call, so a step cannot be retried or paused alone |
| A provider's agent platform | Many features are ready | Ties tools and conversations to one provider |

## Decision

We will build one runtime module that owns the agent loop, the tools and the prompt. No other code imports the AI SDK.

### Agent declaration

1. The repository holds each agent as a declaration: a key, a system prompt, a tool list, a skill list and limits on steps and tokens.
2. A skill is a `SKILL.md` file with instructions and no script. An agent loads it when needed. The coach's questioning method is a skill.
3. The runtime builds each prompt in a fixed order: shared safety rules, agent prompt, skill list, conversation, then marked untrusted content.
4. A member can set the coach's name, picture and tone. The runtime treats them as data, so they never replace the shared rules.

### Tools

5. One factory registers every tool. It runs these checks in order: arguments, the member's rights, limits, the action itself, then the result.
6. The model never sees a tool that the member may not use. The member's id comes from the session, never from the model.
7. A tool queries Postgres as the member. Its transaction sets the `authenticated` role and the member's id, so RLS filters every row. No tool body uses the service role.
8. Plain code checks results. For example, each source that a drafted lesson cites must exist. A model never approves its own output.

Each tool declares one approval level:

| Level | Meaning | Approval |
| --- | --- | --- |
| `read` | Reads data | None |
| `write` | Changes only the member's own data, and can be undone | None. The agent reports the change. |
| `approve` | Affects other people or cannot be undone | Always |

A tool that fits two levels takes the stricter one.

### Models

9. Settings hold one chat model for both agents. Agent code never names a model.
10. The chat model must support tool calls. The settings screen tests this before it saves.

### Output

11. A reply renders as Markdown without images or raw HTML. An image loads without a click, so its URL could send private text to another server.

## Consequences

### Easier

- Access rules live in one place for screens and agents.
- A third agent needs a prompt, a tool list and tests.

### Harder

- A tool registered outside the factory would skip every check. Only `defineTool` can build a `Tool`: the type carries a brand that nothing else adds, and a lint rule rejects a cast to `Tool`.
- Small local models can fail at tool calls. The project must publish the models it has tested.
- Marked text lowers the risk of injected instructions but does not remove it. Rights and approvals remain the real limit.

## Confirmation

- A test asks the coach about a document that the member cannot open. The answer reveals nothing from it.
- A test proves that role settings do not leak from one transaction to the next on a shared connection.
- One evaluation set runs on a hosted model and on a local model.
