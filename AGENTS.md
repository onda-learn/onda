# Onda

Source-available, AI-native microlearning LMS. Each organization hosts its own installation. The first client is a mobile web app.

The repository holds one Next.js project at its root, documentation and BMad tooling. Setup steps are in `CONTRIBUTING.md`.

## Commands

Run the narrow command for what you changed. CI runs them all.

| Command | Does |
| --- | --- |
| `pnpm install` | Install from the lockfile |
| `pnpm dev` | Start the app at `http://localhost:3000` |
| `pnpm build` | Production build, no credentials needed |
| `pnpm format` | Format code, styles and settings with Prettier. Markdown stays hand-formatted. `pnpm check:format` only checks |
| `pnpm lint` | ESLint with the import-boundary rules |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm check:react` | Fail when React Doctor reports any problem, which keeps its score at 100. Runs offline |
| `pnpm check:messages` | Fail when `messages/en.json` and `messages/vi.json` differ in keys |
| `pnpm check:docs` | Fail when a feature or workflow page lacks the front matter that agents read, a relative link leads nowhere, two ADRs share a number or a table has no page |
| `pnpm check:agents` | Fail when an agent skill breaks the rules of ADR-0024 |
| `pnpm check:migrations` | Fail when a migration released in the newest `v*.*.*` tag changed or was removed, or when a new one is not after the newest on `main` or is dated in the future |
| `pnpm check:release vX.Y.Z [notes-file]` | Fail when the tag differs from `package.json`, `CHANGELOG.md` lacks the version or the Vercel worker names another image; write its notes |
| `pnpm test:unit` | Vitest unit band |
| `pnpm worker` | Start the job worker. Needs the local stack. `pnpm worker:check` reports whether one is alive |
| `pnpm index:lessons` | Index published lessons once for search. Needs `ONDA_MODEL_EMBEDDING` |
| `pnpm db:start`, `db:stop`, `db:reset` | Local Supabase stack (Docker) |
| `pnpm starter:load en vi` | Load the starter course into the local stack. No language loads the default one |
| `pnpm db:migrate` | Apply the pending migrations to `DATABASE_URL`. Runs again safely |
| `pnpm test:integration` | Vitest against the running local stack |
| `BASE_URL=<url> pnpm test:smoke` | Sign-in happy path against a deployed URL. No local stack |
| `pnpm eval --cases 4,5 --repeat 3` | Run Mây's eval cases on the configured model. Costs model calls and leaves rows. Local database only |
| `pnpm test:e2e` | Build, then Playwright on the production build at a phone viewport |

## Read first

| Touching | Read |
| --- | --- |
| Anything under `docs/` | `docs/README.md`, then activate the `diataxis-writer` skill before you write |
| Onda screens, components, interaction states or UI copy | Use the `onda-design-system` skill and its visual and interaction references. |
| Building, wiring or auditing an Onda screen | Use `studio-mock-builder` to keep the Studio mock and production screen in sync. |
| Product behavior, business rules or user flows | Read both `docs/features/README.md` and `docs/workflows/README.md`, then the relevant pages in each folder. |
| Installation, upgrade or a manual step of the operator | `docs/operator-guide/README.md` |
| Architecture, platform or cross-cutting rules | `docs/adr/`. Add or supersede an ADR. Never override one from code. For v0.1, start with `_bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md`. |
| Code or tests | `docs/development-guide/implementation-rules.md` |
| A test, a test report or a manual session | `docs/testing/README.md` |
| A browser test in `tests/e2e/` | `docs/testing/browser-tests.md`, then activate the `e2e-test-builder` skill |
| Tables, migrations, RLS | `docs/data-models/README.md`, then activate the `data-model-designer` skill before you design or edit a model |
| Learning design, or anything in `docs/research/` | `docs/research/README.md` for the evidence and confidence rules |
| Licensing or contributions | `LICENSE.md`, `COMMERCIAL.md`, `CLA.md` |

## Keep business documentation in sync

These rules apply to every agent and workflow, including BMad. Onda maintains its business documentation separately from `_bmad-output/`.

- Each fact has one defining page: business rules in `docs/features/`, business flows in `docs/workflows/`, commands and manual database edits in `docs/operator-guide/`, technical decisions in `docs/adr/`, table contracts in `docs/data-models/`, release scope and build plans in `_bmad-output/`. `docs/README.md` holds the full rule. An ADR holds no business rule and no release plan.
- Check both folders whenever you define, change, implement or review product behavior. This includes PRDs, UX designs, stories, acceptance criteria and bug fixes.
- In the same change, update affected pages or create missing ones. Put behavior, permissions and business rules in `docs/features/`. Put end-to-end steps, handoffs and failure paths in `docs/workflows/`. Link each workflow to the features that own its rules.
- Before finishing, check both indexes, links and diagrams. Keep `Planned` and `Built` accurate. Distinguish proposals from approved behavior. Leave unaffected pages unchanged.
- In a read-only review, report missing or conflicting documentation with the affected paths.

### What a business page holds

- A page in `docs/features/` or `docs/workflows/` states behavior and business rules: who may do what, what a member gets, limits and failure paths.
- Leave out layout, breakpoints, motion, focus and other screen detail. The code and the `onda-design-system` skill hold them. Name a control only when a member needs the name to find the feature.
- A stopgap is not a rule. When a task has no screen yet, say who may do it and that Onda has no screen for it. Put the manual steps, such as an edit in Supabase Studio, only in `docs/operator-guide/`.
- Both folders are business documentation. A workflow is a business flow, not a technical guide. Name no table, column, setting, command or service such as Supabase. `docs/README.md` names the one exception.
- A technical page does not repeat a business rule. An ADR names the mechanism and links to the feature page. A data-model page states access only as the conditions of its policies.

### No contradictions

- A page never contradicts the code. For behavior that is built, the code decides: when they disagree, check the code and fix the page.
- One exception: the code may break a rule that a page states as a decision. That can be a defect. Report it to the maintainer, and leave the rule as it is.
- Pages never contradict each other. Before you finish, search the other pages for each fact you wrote or changed. Fix each copy, or replace it with a link to the page that owns the fact.
- When the code cannot settle a conflict, raise it with the maintainer. Do not pick a side in a page.
- `docs/README.md` holds the full rule, under "When pages disagree".

## Architecture

ADR-0001 owns the stack and its reasons. `docs/adr/README.md` lists the decisions on access, files, agents, language and ingestion.

- **Next.js** serves the mobile web app and the API.
- **Supabase** (Cloud or self-hosted) supplies Postgres, auth, files, realtime and vector search.
- **One Node worker** runs document ingestion and every agent run. It shares the app's codebase and Docker image.

These rules hold across all parts:

- RLS decides who can read data. An agent's tools act as the member, never with the service role.
- The server scores answers. The browser never does.
- Write a failing test before you change behavior.
- Run a code review on a large or complex code change before you verify it. Fix what it finds first.
- Before each push to a pull request, run the checks that CI runs and read the result of each. After the push, watch the pull request until CI is green and the branch has no conflict with `main`. Fix a red check or a conflict at once.
- Avoid many small migration files in one upgrade. Keep one file per feature, amend it in place, and fold scattered files into it before the branch merges. A migration on `main` is frozen. `docs/development-guide/implementation-rules.md` holds the rule.
- Community serves one organization per installation. Do not add a tenant identifier.
- Code gives each kind of work a model class, and settings map the class to a model. Agents never name a model.
- AI calls must work with the organization's own key and with OpenAI-compatible local models.

## Licensing limits

- Call Onda "source-available", never "open source".
- Never copy, translate or closely rewrite code from GPL, AGPL, source-available or unlicensed projects. Learn from their behavior and docs instead.
- Check the license before adding a dependency. Onda is also sold under commercial licenses, so GPL and AGPL packages cannot ship in it.

## BMad

- BMad installs `_bmad/` and its skills. Do not hand-edit them. Put overrides in `_bmad/custom/`.
- All skills for work in this repository live in `.agents/skills/`, and `.claude/skills/` links to them. `skills/onda` is a product: members install it to use Onda through their own agent. Use `npx skills` for installed skills, so `skills-lock.json` stays current. `data-model-designer`, `onda-design-system`, `studio-mock-builder` and `e2e-test-builder` belong to this repository, so edit them directly. Such a skill carries `internal: true` under `metadata`, so that `npx skills add onda-learn/onda` offers members only `onda`. `_project/testing/` holds the environment facts that the `manual-tester` skill reads.
- Run BMad scripts with `uv run`, not `python`.
- BMad writes to `_bmad-output/` by default. Save decision records in `docs/adr/` instead, and follow `docs/adr/README.md`.

## Writing

- Activate the `diataxis-writer` skill before you write in a doc under `docs/`: a new page, an added line, a restructure or a cut. Keep one reader job per page.
- Add a fact once, on the page that owns it, and link to it from the others. Split a page that holds more than one subject. Do not let it grow.
- Write repository docs, commit messages, pull requests and review comments in English: short sentences, plain words, one idea per sentence.
- Answer every review finding on a pull request. Say what you changed and in which commit, or why you left it.
- Keep personal values, research findings and untested ideas distinguishable.
- Use the `no-ai-slop` skill to tighten prose that people will read. Use the `system-prompt-creator` skill before you write an agent's system prompt or skill.
- A page in `docs/features/` or `docs/workflows/` carries `description`, `audience` and `shipped` in its front matter, and keeps behavior that is not built under a heading that starts with `Planned`. Agents read these pages to answer members. `docs/README.md` defines the fields.
- Write an undecided idea or a possible future feature in no document. Raise it with the maintainer instead.
- The repository is public. Never name private projects, clients or companies.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
