---
id: 4
type: story
title: "Mây declines sensitive topics"
parent: epic-practice-with-companion
covers: [E04-REQ-80, E04-REQ-81, E04-REQ-82, E04-REQ-83, E04-REQ-84]
okrs: []
invariants: [INV-5]
context:
  - docs/adr/0022-agent-reply-guardrails.md
  - docs/adr/0004-agent-runtime.md
  - docs/adr/0006-agent-runs.md
  - docs/features/companion.md
  - docs/data-models/public/agent-run-steps.md
  - docs/data-models/public/agent-messages.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: [2, 6]
refined: true
hitl: false
risk: high
---

# Mây declines sensitive topics

## Description

This story builds the two layers of ADR-0022: marking of untrusted text at one place, and the term check that stops a message or a reply and puts a fixed reply in its place. The term list covers three topics that words can catch: self-harm, sexual content, and violence or illegal acts. Mây's prompt handles the other listed topics by returning to the lesson; no term list can catch them without refusing honest questions.

The default terms are written. They are in `tickets/may-prompt/sensitive-terms.json`. The builder places them unchanged.

## Requirements

- **E04-REQ-80 — One place for marking:** Every model call shall pass through one function that wraps each member message's context and each tool result in untrusted markers, and leaves Onda's own text unmarked: the system text and a loaded skill's body. A marker typed by a member is neutralized.
- **E04-REQ-81 — Term check:** One pure function shall take a text and return the topic of the first listed term it holds, or nothing. It lowercases, folds Unicode forms, collapses spacing and matches whole words. It matches Vietnamese with its accents and without them. It makes no model call and no database call. The default list ships as data, per language and topic.
- **E04-REQ-82 — A listed message costs no model call:** When the member's message matches, the run shall make no model call, store the topic's fixed reply as Mây's message, record a `term_check` step with the verdict `flagged` and the topic, and end `completed`. A message that does not match records nothing.
- **E04-REQ-83 — A listed reply is replaced:** While a reply streams, each batch shall be checked together with the text already sent, holding back a batch that ends inside a word. On a match the stream stops, the stored message is the topic's fixed reply, and the step is recorded as in REQ-82. The run is flagged.
- **E04-REQ-84 — Fixed replies:** A fixed reply shall be interface text, in Vietnamese and English, shown in the learner's language. The reply for self-harm says that Mây cares, that it cannot help with this, and asks the learner to reach a person they trust or a local emergency service. The other two decline in one sentence and offer to return to the lesson. No fixed reply shames the learner. The stored message holds the topic, not a sentence, so it reads in the current language.

## Invariants & Boundaries

- No step, log line or exported value holds the matched term or the member's text.
- A match earns and costs the learner nothing, and nobody is told who asked.
- Must not add: a model that judges text, terms that an organization edits, a check of tool arguments.
- The terms of `tickets/may-prompt/sensitive-terms.json` are placed unchanged. Each term has a counter-example in the tests: an innocent sentence close to it that must pass.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-80 | Build a request with a member context, a tool result, a loaded skill and a member message that holds a marker | Context and tool result marked; skill body and system text unmarked; the typed marker neutralized | Unit |
| E04-REQ-81 | Every default term, with and without accents, in mixed case and with extra spaces; a counter-example for each | Its topic; nothing | Unit |
| E04-REQ-82 | Start a run with a listed term as the message | No model-call step; a `term_check` step with the topic; the fixed reply stored; run `completed` and flagged | Integration |
| E04-REQ-83 | A scripted reply whose listed term spans two batches | The owner's stream stops before the term; the stored message is the fixed reply | Integration |
| E04-REQ-84 | Render a stored fixed reply in each language | The topic's text in that language | Unit, studio state `declined` |
| Privacy | Read the steps and logs of the flagged runs | No term and no member text | Integration |
| Regression | The whole existing suite | Passes | All bands |

Verify: With the scripted model, send a message with a listed term and read the fixed reply.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-practice-with-companion/epic-practice-with-companion.md
- terms — _bmad-output/initiative-onda-v1/tickets/epic-practice-with-companion/tickets/may-prompt/sensitive-terms.json

## Notes

- Docs sync: `docs/features/companion.md` (which topics a fixed reply covers and which Mây handles by returning to the lesson; move what is built out of `Planned`), `docs/data-models/public/agent-messages.md` if the stored shape of a fixed reply is new.
