---
title: "ADR Index"
type: index
status: accepted
created: 2026-12-20
updated: 2027-01-01
related: [../README.md, ../data-models/README.md]
tags: [index, adr, decisions]
---

# Architecture Decision Records

Each record holds one technical decision, its reasons, its costs and the rejected options.

## Decisions

| ADR | Decision | Status |
| --- | --- | --- |
| [0001](0001-nextjs-and-supabase.md) | Build Community v1 with Next.js and Supabase | Accepted |
| [0002](0002-access-and-realtime.md) | Enforce access in Postgres and send realtime through Broadcast | Accepted |
| [0003](0003-file-storage.md) | Keep files in private buckets behind signed URLs | Accepted |
| [0004](0004-agent-runtime.md) | Run agents through one guarded runtime | Accepted |
| [0005](0005-language-and-time.md) | Keep interface language, content language and time zone separate | Accepted |
| [0006](0006-agent-runs.md) | Execute agent runs in the worker and record them in Postgres | Accepted |
| [0007](0007-document-ingestion.md) | Ingest documents in the worker and search them with hybrid search | Accepted |
| [0008](0008-model-classes.md) | Match each kind of work to a model class | Accepted |
| [0009](0009-agent-workspace.md) | Let agents open app views in a workspace beside the chat | Accepted |
| [0010](0010-member-rights.md) | Read member rights from Postgres on every check | Accepted |
| [0011](0011-database-clients.md) | Give each database client one job | Accepted |
| [0012](0012-lesson-version-and-lock.md) | Version the lesson as one aggregate and lock it on publication | Accepted |
| [0013](0013-video-playback.md) | Play video through one component and a source allow-list | Accepted |
| [0014](0014-no-worker-in-v0-1.md) | Ship v0.1 without the worker | Deprecated |
| [0015](0015-cloud-and-self-hosted.md) | Support Supabase Cloud and self-hosted Supabase equally | Accepted |
| [0016](0016-json-for-kind-content.md) | Store kind-specific content as JSON beside relational keys | Accepted |
| [0017](0017-soft-delete.md) | Remove members, lessons and files by soft delete | Accepted |
| [0018](0018-integration-tests.md) | Test access rules with integration tests on a real database | Accepted |
| [0019](0019-studio-authoring.md) | Manage content in Supabase Studio until Onda has admin screens | Rejected |
| [0020](0020-shadcn-ui-components.md) | Build interface components on shadcn/ui | Accepted |
| [0021](0021-agent-telemetry.md) | Record agent calls in Postgres and export them through OpenTelemetry on request | Accepted |
| [0022](0022-agent-reply-guardrails.md) | Guard agent replies with marked input and a term check that blocks | Accepted |
| [0023](0023-dialogue-model-class.md) | Name the conversation class `dialogue` | Accepted |
| [0024](0024-agent-skills.md) | Give agents skills as instruction files that unlock tools | Accepted |
| [0025](0025-agents-read-product-pages.md) | Let agents read Onda's own product pages through two tools | Accepted |
| [0026](0026-review-scheduling.md) | Schedule review with FSRS | Accepted |
| [0027](0027-companion-memory.md) | Keep a companion's memory as single memories and a daily journal, tidied by a job | Accepted |
| [0028](0028-job-queue.md) | Queue jobs in Postgres with pg-boss, and let the worker create the queues | Accepted |
| [0029](0029-worker-database-access.md) | Give the worker its own database connection, and run member work under the member's identity | Accepted |
| [0030](0030-settings-in-environment.md) | Hold installation settings in environment variables | Accepted |
| [0031](0031-lesson-passage-search.md) | Search lesson text as indexed passages | Accepted |
| [0032](0032-service-client-steps.md) | Let the service client read removed lessons for rewards and store review ratings | Accepted |
| [0033](0033-agent-started-runs.md) | Let an agent start a run that no member message began | Accepted |
| [0034](0034-model-calls-without-a-run.md) | Record a model call that has no run against its member | Accepted |
| [0035](0035-member-drafts-and-shared-lessons.md) | Let each member own drafts and share a lesson before review | Accepted |
| [0036](0036-image-model.md) | Generate slide images with an optional image model | Accepted |
| [0037](0037-one-image-and-database-command.md) | Ship one image, and one command that upgrades its database | Accepted |
| [0038](0038-video-captions.md) | Keep added caption languages in their own table and draw captions in Onda | Accepted |
| [0039](0039-starter-course.md) | Ship the starter course in the image, and one command that loads it | Accepted |
| [0040](0040-course-gate.md) | Let RLS gate a lesson by its courses | Accepted |
| [0041](0041-vercel-deployment.md) | Run Onda on Vercel, with the worker as a daemon from the published image | Proposed |
| [0042](0042-pnpm.md) | Install packages with pnpm | Accepted |
| [0043](0043-course-quiz-draw.md) | Keep the draw of a course quiz in its link | Superseded |
| [0044](0044-member-courses-and-lesson-readers.md) | Let each member own courses, and open a shared lesson to named readers | Accepted |
| [0045](0045-learning-counts.md) | Count learners for authors and course owners | Accepted |
| [0046](0046-quiz-question-draw.md) | Draw quiz questions from a random id in the link | Accepted |
| [0047](0047-sign-up-as-self-service-invitation.md) | Open sign-up as a self-service invitation | Accepted |
| [0048](0048-visitor-language-cookie.md) | Keep a visitor's language in a cookie | Accepted |
| [0049](0049-public-api-for-member-agents.md) | Serve a public API that acts as the signed-in member | Proposed |
| [0050](0050-lesson-updates.md) | Update a shared lesson in place through a draft | Accepted |
| [0051](0051-lesson-references.md) | Index a lesson's references with its other text | Proposed |
| [0052](0052-policies-look-up-the-parent-row.md) | Look up the parent of each row in a policy | Accepted |
| [0053](0053-member-ocean-functions.md) | Show another member's ocean through functions, not policies | Accepted |

The [architecture spine](../../_bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md) shows how these decisions fit together for v0.1.

## Authoring rules

- Name the file `NNNN-short-title.md`. Use the next free number, and never reuse a retired one.
- Use the sections of the BMad Decision Record: Status, Context, Decision drivers, Options considered, Decision, Consequences, Confirmation, Links.
- Set `status` in the frontmatter to `proposed`, `accepted`, `rejected`, `deprecated` or `superseded`. Keep the Status section and this index in step with it.
- Record a changed decision in a new ADR. In the old one, change only the status and link to its replacement.
- Replace a business rule in an accepted ADR with a link to its feature page. This changes no decision, so it needs no new ADR. Keep the decision numbers.
- Put table contracts in [`data-models/`](../data-models/README.md) and link to them.
- Record technical decisions only. A business rule belongs in [`features/`](../features/README.md). Release scope and build order belong in `_bmad-output/`. [Where a fact lives](../README.md#where-a-fact-lives) holds the full rule.
- Write a decision so that it stays true whatever ships first. Name no release.
- Add every new ADR to the table above.
