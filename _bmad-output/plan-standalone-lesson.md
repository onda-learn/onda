---
title: Practice asking an open question on a phone
type: feature
ticket: ''
created: '2026-12-20'
status: superseded
superseded_by: initiative-onda-v1/prd-onda-v1/prd-onda-v1.md
baseline_revision: '37c5dc0cb02f63738b9db2480c99d8285fd9b218'
route: full
route_source: auto
risk: low
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
context:
  - AGENTS.md
  - _bmad-output/brief-onda/brief-onda.md
  - docs/adr/0001-nextjs-and-supabase.md
  - docs/adr/0005-language-and-time.md
  - docs/research/01-learning-science/learning-design-guide.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem.** Onda has no runnable experience yet. We need to see whether a short, voluntary lesson makes a useful distinction clear and gives someone a chance to apply it.

**Approach.** Build one mobile web lesson from the [brief](brief-onda/brief-onda.md). Show how a question can suggest an answer. Let the learner choose a more open question, receive feedback, then try a different situation or finish.

**Success signal.** On a phone, someone can open the lesson directly, recover from a mistaken choice and complete a fresh case without an account or course enrollment.

## Boundaries & Constraints

**Always.** Use original public examples only. The Next.js server evaluates every submitted choice. Keep the answer key on the server. Maintain equivalent Vietnamese and English experiences. Leave the person free to stop.

**Never.** Do not expose organizational content, retain responses, collect personal data or label fixed feedback as AI. Authentication, Supabase persistence, courses, authoring, AI coaching, groups and reporting are outside this first change.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected behavior | Error handling |
| --- | --- | --- | --- | --- |
| A | Direct entry | Fresh visit to / | Show the goal, contrasting examples and an invitation to practice | Unsupported locale falls back to English |
| B | Leading question | Select an answer that presumes a cause | Explain the assumption and offer a retry | Keep the case available |
| C | Open question | Select a neutral prompt | Explain why it leaves room for an answer | Allow a fresh case or finish |
| D | Invalid submission | Missing choice, malformed input or unknown case or choice | Return a client error without an evaluation | Preserve a path to retry |
| E | Interrupted submission | Server unavailable | Keep the selected option | Show a retryable message without marking the answer wrong |

</frozen-after-approval>

## Code Map

- The repository has no app manifest, test runner or build scripts. Use a single Next.js App Router project at the root. No worker or data model is needed for the public sample.
- AGENTS.md and docs/adr/0001-nextjs-and-supabase.md require server scoring. The brief defers the group activities mentioned in the older ADR context.
- docs/adr/0005-language-and-time.md requires message files from the first screen. Keep interface strings distinct from lesson text.

## Tasks & Acceptance

**Execution**

- [ ] Check third-party licenses before adding dependencies. Create package.json, package-lock.json, tsconfig.json, eslint.config.mjs and framework files. Update .gitignore for local output and secrets.
- [ ] Create messages/en.json and messages/vi.json. In app/layout.tsx and app/page.tsx choose a supported browser language and render the sample with a language control.
- [ ] Write the worked example and two distinct practice cases in lessons/open-questions.ts. Keep evaluation and answer-specific explanations in server/evaluate.ts. Validate input in app/api/practice/route.ts.
- [ ] Implement selection, feedback, retry, next case, finish and restart in app/practice.tsx and app/globals.css. Support keyboard navigation and announced feedback.
- [ ] Cover the matrix in tests/practice.test.ts and tests/lesson.spec.ts. Configure browser checks in playwright.config.ts.
- [ ] Record setup in CONTRIBUTING.md and runnable commands in AGENTS.md. Keep the existing architecture decisions unchanged.

**Acceptance criteria**

- WHEN a learner finishes, the app shall offer one prompt to try in a real conversation.
- WHEN the learner restarts, the app shall clear the previous response and feedback.
- WHEN the learner switches interface language, the page shall reflect that language without a locale in the URL.
- WHILE a submission is pending, the app shall prevent an accidental duplicate submission.
- WHEN viewed at 320 CSS pixels, the lesson shall fit without horizontal scrolling.

## Implementation Notes

## Plan Change Log

## Review Triage Log

## Design Notes

Use the feedback question from the brief as the worked example. Contrast “Did the schedule cause the delay?” with “What happened before the delay?” Use different contexts for practice. Include a reminder to pause after asking. A selected response demonstrates recognition only. Avoid implying that the learner has mastered conversation skills.

## Verification

- `npm ci` — dependencies install from the lockfile.
- `npm run lint` and `npm run typecheck` — no errors.
- `npm test` — both case keys and invalid request handling pass.
- `npm run build` — the production app builds without external credentials.
- `npm run test:e2e` — mobile and desktop paths, language switching, keyboard operation and retry after a failed request pass.
