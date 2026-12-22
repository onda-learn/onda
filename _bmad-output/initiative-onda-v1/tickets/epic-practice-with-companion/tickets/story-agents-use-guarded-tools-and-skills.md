---
id: 10
type: story
title: "Agents use guarded tools and skills"
parent: epic-practice-with-companion
covers: [E04-REQ-50, E04-REQ-51, E04-REQ-52, E04-REQ-53, E04-REQ-54, E04-REQ-55, E04-REQ-56]
okrs: []
invariants: [INV-7]
context:
  - docs/adr/0004-agent-runtime.md
  - docs/adr/0006-agent-runs.md
  - docs/adr/0010-member-rights.md
  - docs/adr/0011-database-clients.md
  - docs/adr/0024-agent-skills.md
  - docs/data-models/public/agent-messages.md
  - docs/data-models/public/agent-runs.md
  - docs/data-models/public/agent-run-steps.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: [2]
refined: true
hitl: false
risk: high
---

# Agents use guarded tools and skills

## Description

A run so far is one model call. This story lets the model call tools and load skills, under the checks of ADR-0004 and ADR-0024. It ships the mechanism, one real tool that proves it, and one small skill that proves loading. Mây's own skills, prompt and lesson tools come in story 4.6.

## Requirements

- **E04-REQ-50 — Tool factory:** One function shall register every tool: a key, a description, a zod schema for its arguments, an approval level (`read`, `write` or `approve`), a rule for which member may use it, and a body. A call passes these checks in order: arguments, the member's rights, limits, the body, then the result. The member's id comes from the run, never from the model. A tool of level `approve` cannot be registered until the approval flow exists.
- **E04-REQ-51 — Acts as the member:** A tool body shall read and write Postgres as the member of the run, so RLS filters every row. No tool body uses a privileged connection.
- **E04-REQ-52 — Loop:** The run shall let the model call tools until it replies or reaches the step limit of its agent. Each model call and each tool call is one recorded step. The tool call and its result are stored as messages of the conversation, so a retry repeats no finished step. A run that reaches the step limit ends `failed` with a code.
- **E04-REQ-53 — What the model sees:** The model's tool list shall hold the agent's tools that the member may use, and nothing else. The list and the system text are identical on every call of a run. A tool that fails returns a coded error to the model, with no internal detail.
- **E04-REQ-54 — Skills:** A skill shall be a folder with a `SKILL.md` whose front matter follows ADR-0024. The system text lists the agent's skills by description. `load_skill` returns one listed skill and refuses any other. An entry point may name a skill when it starts a run, and the run then loads it as a recorded step before the first model call. A tool that a skill names is refused until that skill is loaded in the conversation, and the refusal names the skill. Each load records the skill's name and a hash of its body.
- **E04-REQ-55 — Who may start an agent:** An agent's declaration shall say which members may use it. A run started by another member ends `failed` without a model call.
- **E04-REQ-56 — Checks:** CI shall fail when a skill folder holds a script, when a skill's name differs from its folder, when an agent lists a missing skill, or when a skill names a tool its agent does not list.

## Invariants & Boundaries

- Ships exactly one real tool, `get_lesson`, level `read`: the title, goal and content language of one lesson the member may read. Ships exactly one skill, a short self-check skill that names `get_lesson`. The agent `may` lists both.
- Must not add: Mây's real prompt, lesson or search tools, the approval flow, guardrails, a screen.
- Only the gateway imports an AI package. The loop is Onda's own: one model call per step.
- Must not change an existing migration. A new migration may replace `public.start_agent_run` to accept the entry skill.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-50 | Each check fails in turn: bad arguments, a member without the right, a limit, a throwing body | The model gets the coded error; later checks do not run; the body does not run before its checks | Unit |
| E04-REQ-50 | Register a tool of level `approve` | Refused at registration | Unit |
| E04-REQ-51 | `get_lesson` as a member for a published lesson, a draft and a deleted one; as an admin for a draft | Found; not found; not found; found | Integration |
| E04-REQ-52 | A scripted model calls a tool, then replies; the worker dies after the tool step; the model calls tools without end | Steps for both calls and stored messages; the retry makes no second tool call; `failed` at the step limit | Integration |
| E04-REQ-53 | Compare the system text and tool list across the calls of one run; run as a member who may not use a tool | Identical; the tool is absent from the list | Integration |
| E04-REQ-54 | Start with an entry skill; call `load_skill` for a listed and an unlisted skill; call the gated tool before and after loading; edit one word of the skill | A load step before the first model call and no model call between; returned and refused; refused with the skill's name, then allowed; a different hash | Integration, unit for parsing |
| E04-REQ-55 | Start an agent the member may not use | `failed`, no model-call step | Integration |
| E04-REQ-56 | One fixture for each of the four faults | The check fails and names the fault | Unit |
| Regression | The whole existing suite | Passes | All bands |

Verify: With the scripted model, start a run with the self-check skill and read its load step, its tool step and the reply.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-practice-with-companion/epic-practice-with-companion.md
- built on — stories 4.2 and 4.9: `server/agents/`

## Notes

- Docs sync: the data-model pages only if a contract changes; `CONTRIBUTING.md` for how to add a tool and a skill.
